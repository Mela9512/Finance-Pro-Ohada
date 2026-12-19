import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DocumentEntity, DocumentCategory } from '../../entities/document.entity';
import { createClient } from '@supabase/supabase-js';
import * as crypto from 'crypto';

const supabaseUrl = process.env.SUPABASE_URL || 'https://lacapogzijbmabzwxexl.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || '';
const BUCKET = 'documents';

export type DocumentWithAvailability = Omit<DocumentEntity, 'fileData'> & { hasFile: boolean };

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);
  private supabase = createClient(supabaseUrl, supabaseServiceKey);

  constructor(
    @InjectRepository(DocumentEntity)
    private readonly documentRepo: Repository<DocumentEntity>,
  ) {}

  // List documents for a company, optionally filtered by category (never loads bytea blobs)
  async listDocuments(companyId: string, category?: string): Promise<DocumentWithAvailability[]> {
    const query = this.documentRepo
      .createQueryBuilder('doc')
      .addSelect('CASE WHEN doc."fileData" IS NOT NULL THEN 1 ELSE 0 END', 'has_db_file')
      .where('doc.companyId = :companyId', { companyId })
      .andWhere('doc.isDeleted = false');

    if (category && category !== 'ALL') {
      query.andWhere('doc.category = :category', { category });
    }

    const { entities, raw } = await query.orderBy('doc.createdAt', 'DESC').getRawAndEntities();

    return entities.map((entity, idx) => {
      const hasDbFile = Number(raw[idx]?.has_db_file) === 1;
      const hasStorageUrl = Boolean(entity.storageUrl && entity.storageUrl.trim().length > 0);
      return {
        ...entity,
        hasFile: hasDbFile || hasStorageUrl,
      };
    });
  }

  // Upload a file: persist binary in PostgreSQL (guaranteed) + optional Supabase Storage mirror
  async uploadDocument(
    companyId: string,
    uploadedBy: string,
    file: Express.Multer.File,
    options: {
      name?: string;
      category?: DocumentCategory;
      tags?: string[];
      linkedPieceNumber?: string;
      linkedEntryId?: string;
    },
  ): Promise<DocumentWithAvailability> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Aucun fichier reçu.');
    }

    const year = new Date().getFullYear();
    const category = options.category || 'DIVERS';
    const uniqueId = crypto.randomUUID();
    const ext = file.originalname.includes('.') ? file.originalname.split('.').pop() : 'bin';
    const storagePath = `${companyId}/${year}/${category}/${uniqueId}.${ext}`;

    // Compute SHA-256 fingerprint
    const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Optional mirror to Supabase Storage (non-blocking if bucket is absent or restricted)
    let storageUrl = '';
    try {
      const { error } = await this.supabase.storage
        .from(BUCKET)
        .upload(storagePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (!error) {
        const { data: urlData } = await this.supabase.storage
          .from(BUCKET)
          .createSignedUrl(storagePath, 86400);
        storageUrl = urlData?.signedUrl || '';
      } else {
        this.logger.warn(`Supabase Storage upload ignoré (${error.message}) — fichier persisté en base PostgreSQL.`);
      }
    } catch (err) {
      this.logger.warn(`Supabase Storage indisponible (${err instanceof Error ? err.message : String(err)}) — fichier persisté en base PostgreSQL.`);
    }

    const doc = this.documentRepo.create({
      companyId,
      name: options.name || file.originalname,
      originalName: file.originalname,
      category,
      tags: options.tags || [],
      storagePath,
      storageUrl,
      size: file.size,
      mimeType: file.mimetype || 'application/octet-stream',
      uploadedBy,
      linkedPieceNumber: options.linkedPieceNumber,
      linkedEntryId: options.linkedEntryId,
      sha256,
      fileData: file.buffer,
    });

    const saved = await this.documentRepo.save(doc);
    const { fileData: _omit, ...metadata } = saved;
    return { ...metadata, hasFile: true };
  }

  // Re-attach file binary to an existing legacy document record without losing its metadata
  async reuploadDocumentFile(
    companyId: string,
    id: string,
    file: Express.Multer.File,
  ): Promise<DocumentWithAvailability> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Aucun fichier reçu.');
    }

    const doc = await this.documentRepo.findOne({
      where: { id, companyId, isDeleted: false },
    });
    if (!doc) throw new NotFoundException('Document introuvable');

    const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

    doc.originalName = file.originalname;
    doc.mimeType = file.mimetype || 'application/octet-stream';
    doc.size = file.size;
    doc.sha256 = sha256;
    doc.fileData = file.buffer;

    const saved = await this.documentRepo.save(doc);
    const { fileData: _omit, ...metadata } = saved;
    return { ...metadata, hasFile: true };
  }

  // Retrieve file bytes + metadata for streaming inline (view) or as attachment (download)
  async getDocumentFile(
    companyId: string,
    id: string,
  ): Promise<{ buffer: Buffer; mimeType: string; originalName: string; name: string }> {
    const doc = await this.documentRepo
      .createQueryBuilder('doc')
      .addSelect('doc.fileData')
      .where('doc.id = :id', { id })
      .andWhere('doc.companyId = :companyId', { companyId })
      .andWhere('doc.isDeleted = false')
      .getOne();

    if (!doc) throw new NotFoundException('Document introuvable');

    if (doc.fileData && Buffer.isBuffer(doc.fileData) && doc.fileData.length > 0) {
      return {
        buffer: doc.fileData,
        mimeType: doc.mimeType || 'application/octet-stream',
        originalName: doc.originalName || doc.name,
        name: doc.name,
      };
    }

    // Fallback: try Supabase Storage download
    try {
      const { data, error } = await this.supabase.storage.from(BUCKET).download(doc.storagePath);
      if (!error && data) {
        const arrayBuf = await data.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        if (buffer.length > 0) {
          return {
            buffer,
            mimeType: doc.mimeType || 'application/octet-stream',
            originalName: doc.originalName || doc.name,
            name: doc.name,
          };
        }
      }
    } catch {
      // fall through
    }

    throw new NotFoundException(
      "Le contenu de ce fichier n'a pas été enregistré lors de son ancien téléversement. Cliquez sur « Rattacher le fichier » pour l'associer à cette pièce.",
    );
  }

  // Generate a download URL (local API endpoint when stored in DB, or Supabase signed URL)
  async getDownloadUrl(companyId: string, id: string): Promise<{ url: string }> {
    const doc = await this.documentRepo
      .createQueryBuilder('doc')
      .addSelect('CASE WHEN doc."fileData" IS NOT NULL THEN 1 ELSE 0 END', 'has_db_file')
      .where('doc.id = :id', { id })
      .andWhere('doc.companyId = :companyId', { companyId })
      .andWhere('doc.isDeleted = false')
      .getRawAndEntities();

    const entity = doc.entities[0];
    if (!entity) throw new NotFoundException('Document introuvable');

    if (Number(doc.raw[0]?.has_db_file) === 1) {
      return { url: `/api/documents/${entity.id}/download` };
    }

    const { data } = await this.supabase.storage
      .from(BUCKET)
      .createSignedUrl(entity.storagePath, 86400);

    if (data?.signedUrl) {
      return { url: data.signedUrl };
    }

    if (entity.storageUrl) return { url: entity.storageUrl };

    throw new NotFoundException(
      "Le fichier d'origine est absent du stockage. Veuillez le rattacher à cette pièce.",
    );
  }

  // Soft delete
  async deleteDocument(companyId: string, id: string): Promise<void> {
    const doc = await this.documentRepo.findOne({
      where: { id, companyId, isDeleted: false },
    });
    if (!doc) throw new NotFoundException('Document introuvable');

    try {
      await this.supabase.storage.from(BUCKET).remove([doc.storagePath]);
    } catch {
      // non-blocking
    }

    doc.isDeleted = true;
    await this.documentRepo.save(doc);
  }

  // Get storage stats for the company
  async getStats(companyId: string): Promise<{ count: number; totalSize: number }> {
    const docs = await this.documentRepo.find({
      where: { companyId, isDeleted: false },
      select: ['size'],
    });
    const totalSize = docs.reduce((sum, d) => sum + Number(d.size || 0), 0);
    return { count: docs.length, totalSize };
  }
}
