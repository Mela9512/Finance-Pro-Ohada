import {
  Controller, Get, Post, Delete, Param, Query, UploadedFile,
  UseInterceptors, Body, Res, HttpCode,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { DocumentsService } from './documents.service';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { DocumentCategory } from '../../entities/document.entity';

function buildContentDisposition(disposition: 'inline' | 'attachment', filename: string): string {
  const safeAscii = (filename || 'document').replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(filename || 'document');
  return `${disposition}; filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  // GET /api/documents — list all documents for the current company
  @Get()
  listDocuments(
    @CurrentUser() user: AuthenticatedUser,
    @Query('category') category?: string,
  ) {
    return this.documentsService.listDocuments(user.companyId, category);
  }

  // GET /api/documents/stats — storage stats
  @Get('stats')
  getStats(@CurrentUser() user: AuthenticatedUser) {
    return this.documentsService.getStats(user.companyId);
  }

  // POST /api/documents/upload — upload a file
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB max
  }))
  uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('name') name?: string,
    @Body('category') category?: DocumentCategory,
    @Body('tags') tags?: string,
    @Body('linkedPieceNumber') linkedPieceNumber?: string,
    @Body('linkedEntryId') linkedEntryId?: string,
  ) {
    return this.documentsService.uploadDocument(user.companyId, user.userId, file, {
      name,
      category,
      tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      linkedPieceNumber,
      linkedEntryId,
    });
  }

  // POST /api/documents/:id/reupload — re-attach binary file to an existing document record
  @Post(':id/reupload')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB max
  }))
  reuploadDocumentFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.documentsService.reuploadDocumentFile(user.companyId, id, file);
  }

  // GET /api/documents/:id/view — stream file inline for in-app preview (images, PDFs)
  @Get(':id/view')
  async viewDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const file = await this.documentsService.getDocumentFile(user.companyId, id);
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': buildContentDisposition('inline', file.originalName),
      'Content-Length': String(file.buffer.length),
      'Cache-Control': 'private, max-age=300',
    });
    res.send(file.buffer);
  }

  // GET /api/documents/:id/download — stream file as attachment download
  @Get(':id/download')
  async downloadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const file = await this.documentsService.getDocumentFile(user.companyId, id);
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': buildContentDisposition('attachment', file.originalName),
      'Content-Length': String(file.buffer.length),
    });
    res.send(file.buffer);
  }

  // GET /api/documents/:id/download-url — get a download URL
  @Get(':id/download-url')
  getDownloadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.documentsService.getDownloadUrl(user.companyId, id);
  }

  // DELETE /api/documents/:id — soft-delete a document
  @Delete(':id')
  @HttpCode(204)
  async deleteDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    await this.documentsService.deleteDocument(user.companyId, id);
  }
}
