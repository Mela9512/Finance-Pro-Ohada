import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmployeeEntity } from '../../entities/employee.entity';
import { BulletinPaieEntity } from '../../entities/bulletin-paie.entity';
import { CompanyEntity } from '../../entities/company.entity';
import { SequenceService } from '../../common/services/sequence.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { CreateBulletinDto } from './dto/create-bulletin.dto';
import { computeBulletin } from './payroll-calculations';

const REMUNERATIONS_ACCOUNT = '661'; // Rémunérations directes versées au personnel
const CHARGES_SOCIALES_ACCOUNT = '664'; // Charges sociales (cotisations patronales)
const AVANCES_PERSONNEL_ACCOUNT = '421'; // Personnel, avances et acomptes
const PERSONNEL_ACCOUNT = '422'; // Personnel, rémunérations dues (net à payer)
const SECURITE_SOCIALE_ACCOUNT = '431'; // Sécurité Sociale (CNSS/CNPS)
const RETENUE_SOURCE_ACCOUNT = '447'; // État, Retenues à la source (IRPP/IUTS/TDL/RAV/CF)

@Injectable()
export class PaieService {
  constructor(
    @InjectRepository(EmployeeEntity) private readonly employeeRepo: Repository<EmployeeEntity>,
    @InjectRepository(BulletinPaieEntity) private readonly bulletinRepo: Repository<BulletinPaieEntity>,
    @InjectRepository(CompanyEntity) private readonly companyRepo: Repository<CompanyEntity>,
    private readonly sequenceService: SequenceService,
    private readonly auditLogService: AuditLogService,
    private readonly accountingService: AccountingService,
  ) {}

  getEmployees(companyId: string): Promise<EmployeeEntity[]> {
    return this.employeeRepo.find({ where: { companyId }, order: { nom: 'ASC' } });
  }

  async getNextMatricule(companyId: string): Promise<{ matricule: string }> {
    const peekSeq = await this.sequenceService.peek(companyId, 'EMPLOYEE-MATRICULE');

    const existing = await this.employeeRepo.find({
      where: { companyId },
      select: ['matricule'],
    });
    const used = new Set(existing.map((e) => (e.matricule || '').trim().toUpperCase()));

    let maxNumeric = 0;
    for (const e of existing) {
      const m = /^(\d+)$/.exec((e.matricule || '').trim());
      if (m) {
        const n = Number(m[1]);
        if (n > maxNumeric) maxNumeric = n;
      }
    }

    let seq = Math.max(peekSeq, maxNumeric + 1);
    let candidate = String(seq).padStart(4, '0');
    while (used.has(candidate)) {
      seq += 1;
      candidate = String(seq).padStart(4, '0');
    }
    return { matricule: candidate };
  }

  async createEmployee(companyId: string, userId: string, dto: CreateEmployeeDto): Promise<EmployeeEntity> {
    const customMatricule = dto.matricule?.trim();
    let matricule: string;

    if (customMatricule) {
      const duplicate = await this.employeeRepo.findOne({
        where: { companyId, matricule: customMatricule },
      });
      if (duplicate) {
        throw new ConflictException(`Le matricule « ${customMatricule} » est déjà attribué à un autre salarié.`);
      }
      matricule = customMatricule;
    } else {
      let candidate = '';
      for (let attempt = 0; attempt < 50; attempt++) {
        const seqNumber = await this.sequenceService.next(companyId, 'EMPLOYEE-MATRICULE');
        candidate = String(seqNumber).padStart(4, '0');
        const exists = await this.employeeRepo.findOne({
          where: { companyId, matricule: candidate },
        });
        if (!exists) break;
      }
      matricule = candidate;
    }

    const employee = this.employeeRepo.create({
      companyId,
      matricule,
      civilite: dto.civilite || 'M.',
      nom: dto.nom,
      poste: dto.poste,
      dateEmbauche: dto.dateEmbauche,
      salaireBase: dto.salaireBase,
      numeroCNSS: dto.numeroCNSS,
      dateNaissance: dto.dateNaissance,
      typeContrat: dto.typeContrat || 'CDI',
      dateFinContrat: dto.dateFinContrat,
      horaireUnite: dto.horaireUnite || 'jours',
      niveau: dto.niveau,
      coefficient: dto.coefficient,
      indice: dto.indice,
      categorie: dto.categorie,
      departement: dto.departement,
      qualification: dto.qualification,
      horaire: dto.horaire ?? 30,
      conventionCollective: dto.conventionCollective,
      modePaiement: dto.modePaiement || 'Virement',
      adresse: dto.adresse,
      congesAcquis: dto.congesAcquis ?? 0,
      congesPris: dto.congesPris ?? 0,
      reposCompAcquis: dto.reposCompAcquis ?? 0,
      reposCompPris: dto.reposCompPris ?? 0,
      statut: 'ACTIF',
      createdBy: userId,
    });
    const saved = await this.employeeRepo.save(employee);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'EMPLOYEE_CREATED',
      entityType: 'Employee',
      entityId: saved.id,
      metadata: { matricule: saved.matricule, nom: saved.nom },
    });

    return saved;
  }

  async updateEmployee(
    companyId: string,
    userId: string,
    id: string,
    dto: Partial<CreateEmployeeDto>,
  ): Promise<EmployeeEntity> {
    const employee = await this.employeeRepo.findOne({ where: { id, companyId } });
    if (!employee) throw new NotFoundException('Employé introuvable');

    Object.assign(employee, {
      ...(dto.matricule !== undefined ? { matricule: dto.matricule.trim() || employee.matricule } : {}),
      ...(dto.civilite !== undefined ? { civilite: dto.civilite } : {}),
      ...(dto.nom !== undefined ? { nom: dto.nom } : {}),
      ...(dto.poste !== undefined ? { poste: dto.poste } : {}),
      ...(dto.dateEmbauche !== undefined ? { dateEmbauche: dto.dateEmbauche } : {}),
      ...(dto.salaireBase !== undefined ? { salaireBase: dto.salaireBase } : {}),
      ...(dto.numeroCNSS !== undefined ? { numeroCNSS: dto.numeroCNSS } : {}),
      ...(dto.dateNaissance !== undefined ? { dateNaissance: dto.dateNaissance || null } : {}),
      ...(dto.typeContrat !== undefined ? { typeContrat: dto.typeContrat } : {}),
      ...(dto.dateFinContrat !== undefined ? { dateFinContrat: dto.dateFinContrat || null } : {}),
      ...(dto.horaireUnite !== undefined ? { horaireUnite: dto.horaireUnite } : {}),
      ...(dto.niveau !== undefined ? { niveau: dto.niveau } : {}),
      ...(dto.coefficient !== undefined ? { coefficient: dto.coefficient } : {}),
      ...(dto.indice !== undefined ? { indice: dto.indice } : {}),
      ...(dto.categorie !== undefined ? { categorie: dto.categorie } : {}),
      ...(dto.departement !== undefined ? { departement: dto.departement } : {}),
      ...(dto.qualification !== undefined ? { qualification: dto.qualification } : {}),
      ...(dto.horaire !== undefined ? { horaire: dto.horaire } : {}),
      ...(dto.conventionCollective !== undefined ? { conventionCollective: dto.conventionCollective } : {}),
      ...(dto.modePaiement !== undefined ? { modePaiement: dto.modePaiement } : {}),
      ...(dto.adresse !== undefined ? { adresse: dto.adresse } : {}),
      ...(dto.congesAcquis !== undefined ? { congesAcquis: dto.congesAcquis } : {}),
      ...(dto.congesPris !== undefined ? { congesPris: dto.congesPris } : {}),
      ...(dto.reposCompAcquis !== undefined ? { reposCompAcquis: dto.reposCompAcquis } : {}),
      ...(dto.reposCompPris !== undefined ? { reposCompPris: dto.reposCompPris } : {}),
    });

    const saved = await this.employeeRepo.save(employee);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'EMPLOYEE_UPDATED',
      entityType: 'Employee',
      entityId: saved.id,
      metadata: { matricule: saved.matricule, nom: saved.nom },
    });

    return saved;
  }

  getBulletins(companyId: string): Promise<BulletinPaieEntity[]> {
    return this.bulletinRepo.find({ where: { companyId }, order: { createdAt: 'DESC' } });
  }

  async getBulletinForPdf(companyId: string, id: string) {
    const bulletin = await this.bulletinRepo.findOne({ where: { id, companyId } });
    if (!bulletin) throw new NotFoundException('Bulletin introuvable');

    const [employee, company, yearBulletins] = await Promise.all([
      this.employeeRepo.findOne({ where: { id: bulletin.employeeId, companyId } }),
      this.companyRepo.findOne({ where: { id: companyId } }),
      this.bulletinRepo.find({
        where: { companyId, employeeId: bulletin.employeeId, periodYear: bulletin.periodYear },
      }),
    ]);

    const upToMonth = yearBulletins.filter((b) => b.periodMonth <= bulletin.periodMonth);
    const ytdCumuls = upToMonth.reduce(
      (acc, b) => {
        const d = (b.details || {}) as Record<string, any>;
        const extraTaxes =
          (Number(d.taxeDeveloppementLocal) || 0) +
          (Number(d.redevanceAudioVisuelle) || 0) +
          (Number(d.cacIrpp) || 0) +
          (Number(d.creditFoncierSalarial) || 0);
        acc.brut += Number(b.brut) || 0;
        acc.netImposable += Number(b.salaireImposable) || 0;
        acc.chargesSalariales += (Number(b.totalCotisationsSalariales) || 0) + (Number(b.irpp) || 0) + extraTaxes;
        acc.chargesPatronales += Number(b.totalCotisationsPatronales) || 0;
        acc.heuresTravaillees += Number(d.heuresTravaillees ?? d.nombreJours ?? employee?.horaire ?? 30) || 0;
        acc.heuresSup += Number(d.heuresSup) || 0;
        acc.avantagesEnNature += Number(d.avantagesEnNature) || 0;
        return acc;
      },
      {
        brut: 0,
        netImposable: 0,
        chargesSalariales: 0,
        chargesPatronales: 0,
        heuresTravaillees: 0,
        heuresSup: 0,
        avantagesEnNature: 0,
      },
    );

    return { bulletin, employee, company, ytdCumuls };
  }

  async getEmployeeForRhDocument(companyId: string, employeeId: string) {
    const employee = await this.employeeRepo.findOne({ where: { id: employeeId, companyId } });
    if (!employee) throw new NotFoundException('Employé introuvable');

    const [company, bulletins] = await Promise.all([
      this.companyRepo.findOne({ where: { id: companyId } }),
      this.bulletinRepo.find({
        where: { companyId, employeeId },
        order: { periodYear: 'DESC', periodMonth: 'DESC', createdAt: 'DESC' },
      }),
    ]);

    return {
      employee,
      company,
      latestBulletin: bulletins[0] || null,
    };
  }

  async getPaymentProofData(companyId: string, year?: number, month?: number) {
    const [company, employees, allBulletins] = await Promise.all([
      this.companyRepo.findOne({ where: { id: companyId } }),
      this.employeeRepo.find({ where: { companyId } }),
      this.bulletinRepo.find({
        where: { companyId },
        order: { periodYear: 'DESC', periodMonth: 'DESC', employeeName: 'ASC' },
      }),
    ]);

    const filtered = allBulletins.filter((b) => {
      if (year && b.periodYear !== year) return false;
      if (month && b.periodMonth !== month) return false;
      return true;
    });

    const employeesById = new Map<string, EmployeeEntity>();
    for (const e of employees) employeesById.set(e.id, e);

    const MONTHS = [
      'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
    ];
    const periodLabel =
      year && month
        ? `${MONTHS[month - 1]} ${year}`
        : year
          ? `Exercice ${year}`
          : 'Toutes périodes';

    return { company, bulletins: filtered, employeesById, periodLabel };
  }

  async createBulletin(companyId: string, userId: string, dto: CreateBulletinDto): Promise<BulletinPaieEntity> {
    const employee = await this.employeeRepo.findOne({ where: { id: dto.employeeId, companyId } });
    if (!employee) throw new NotFoundException('Employé introuvable');

    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company?.payrollTaxBrackets?.length || !company?.payrollEmployeeContributions || !company?.payrollEmployerContributions) {
      throw new BadRequestException(
        "Les paramètres de paie de l'entreprise (tranches d'impôt, cotisations salariales/patronales) ne sont pas encore configurés. Renseignez-les dans Administration avant de générer un bulletin.",
      );
    }

    const existing = await this.bulletinRepo.findOne({
      where: { companyId, employeeId: dto.employeeId, periodYear: dto.periodYear, periodMonth: dto.periodMonth },
    });
    if (existing) {
      throw new BadRequestException('Un bulletin existe déjà pour cet employé sur cette période.');
    }

    const baseSalary = Number(employee.salaireBase) || 0;
    const nombreJours = dto.nombreJours ?? Number(employee.horaire ?? 30);
    const primeAnciennete = Number(dto.primeAnciennete ?? 0);
    const primeAncienneteTaux = dto.primeAncienneteTaux !== undefined
      ? Number(dto.primeAncienneteTaux)
      : (baseSalary > 0 && primeAnciennete > 0 ? Math.round((primeAnciennete / baseSalary) * 100000) / 1000 : 0);
    const heuresSupForfait = Number(dto.heuresSupplementairesForfait ?? 0);
    const indRepresentation = Number(dto.indemniteRepresentation ?? 0);
    const indTransport = Number(dto.indemniteTransport ?? 0);
    const indLogement = Number(dto.indemniteLogement ?? 0);
    const primeRisque = Number(dto.primeRisque ?? 0);

    const extraPrimesImposables = Number(dto.primesImposables ?? 0);
    const extraPrimesNonImposables = Number(dto.primesNonImposables ?? 0);

    const totalPrimesImposables =
      extraPrimesImposables +
      primeAnciennete +
      heuresSupForfait +
      indRepresentation +
      indLogement +
      primeRisque;
    const totalPrimesNonImposables = extraPrimesNonImposables + indTransport;

    const result = computeBulletin({
      salaireBase: baseSalary,
      primesImposables: totalPrimesImposables,
      primesNonImposables: totalPrimesNonImposables,
      employeeContributions: company.payrollEmployeeContributions,
      employerContributions: company.payrollEmployerContributions,
      taxBrackets: company.payrollTaxBrackets,
    });

    const tdl = Number(dto.taxeDeveloppementLocal ?? 0);
    const rav = Number(dto.redevanceAudioVisuelle ?? 0);
    const cacIrpp = dto.cacIrpp !== undefined ? Number(dto.cacIrpp) : 0;
    const creditFoncier = Number(dto.creditFoncierSalarial ?? 0);
    const avanceSalaire = Number(dto.avanceSalaire ?? 0);
    const indCompPreavis = Number(dto.indemniteCompensatricePreavis ?? 0);
    const acompteSalaire = Number(dto.acompteSalaire ?? 0);

    const extraFiscalDeductions = Math.round((tdl + rav + cacIrpp + creditFoncier) * 100) / 100;
    const netDeductions = Math.round((avanceSalaire + indCompPreavis + acompteSalaire) * 100) / 100;
    const finalNet = Math.max(0, Math.round((result.net - extraFiscalDeductions - netDeductions) * 100) / 100);

    // Construction des rubriques de gains (exactement comme le modèle officiel)
    const gainLines: Array<{
      code: string;
      label: string;
      nombre?: number;
      base?: number;
      taux?: number;
      gain: number;
    }> = [
      {
        code: '5',
        label: 'Salaire Mensuel',
        nombre: nombreJours,
        base: nombreJours > 0 ? Math.round((baseSalary / nombreJours) * 100) / 100 : baseSalary,
        gain: baseSalary,
      },
    ];
    if (primeAnciennete > 0) {
      gainLines.push({
        code: '15',
        label: "Prime d'Ancienneté",
        base: baseSalary,
        taux: primeAncienneteTaux,
        gain: primeAnciennete,
      });
    }
    if (heuresSupForfait > 0) {
      gainLines.push({ code: '42', label: 'Forfait Heures Supplémentaires', gain: heuresSupForfait });
    }
    if (indRepresentation > 0) {
      gainLines.push({ code: '80', label: 'Indemnité de représentation', gain: indRepresentation });
    }
    if (indTransport > 0) {
      gainLines.push({ code: '115', label: 'Indemnité de transport', gain: indTransport });
    }
    if (indLogement > 0) {
      gainLines.push({ code: '140', label: 'Indemnité de logement', gain: indLogement });
    }
    if (primeRisque > 0) {
      gainLines.push({ code: '145', label: 'Prime Risque', gain: primeRisque });
    }
    if (extraPrimesImposables > 0) {
      gainLines.push({ code: '150', label: 'Autres primes imposables', gain: extraPrimesImposables });
    }
    if (extraPrimesNonImposables > 0) {
      gainLines.push({ code: '155', label: 'Autres indemnités non imposables', gain: extraPrimesNonImposables });
    }

    // Construction des rubriques de cotisations & retenues
    const cotisationLines: Array<{
      code: string;
      label: string;
      base?: number;
      tauxSalarial?: number;
      retenueSalariale?: number;
      tauxPatronal?: number;
      retenuePatronalePlus?: number;
      retenuePatronaleMoins?: number;
    }> = [];

    if (tdl > 0) {
      cotisationLines.push({ code: '500', label: 'Taxe Développement Local', retenueSalariale: tdl, retenuePatronaleMoins: 0 });
    }
    if (rav > 0) {
      cotisationLines.push({ code: '505', label: 'Redevance Audio Visuelle', retenueSalariale: rav, retenuePatronaleMoins: 0 });
    }

    company.payrollEmployeeContributions.forEach((c, idx) => {
      const base = c.ceiling !== undefined ? Math.min(result.assietteCotisations, c.ceiling) : result.assietteCotisations;
      const montant = result.detailCotisationsSalariales[idx]?.montant ?? 0;
      cotisationLines.push({
        code: idx === 0 ? '520' : String(521 + idx),
        label: c.label,
        base,
        tauxSalarial: c.rate,
        retenueSalariale: montant,
        tauxPatronal: 0,
        retenuePatronaleMoins: 0,
      });
    });

    cotisationLines.push({
      code: '525',
      label: 'IRPP',
      retenueSalariale: result.irpp,
      retenuePatronaleMoins: 0,
    });

    if (cacIrpp > 0) {
      cotisationLines.push({
        code: '530',
        label: 'CAC/IRPP',
        base: result.irpp,
        tauxSalarial: result.irpp > 0 ? Math.round((cacIrpp / result.irpp) * 100000) / 1000 : 10,
        retenueSalariale: cacIrpp,
        tauxPatronal: 0,
        retenuePatronaleMoins: 0,
      });
    }

    if (creditFoncier > 0) {
      cotisationLines.push({
        code: '535',
        label: 'Crédit Foncier Salarial',
        base: result.salaireImposable,
        tauxSalarial: result.salaireImposable > 0 ? Math.round((creditFoncier / result.salaireImposable) * 100000) / 1000 : 1,
        retenueSalariale: creditFoncier,
        tauxPatronal: 0,
        retenuePatronaleMoins: 0,
      });
    }

    company.payrollEmployerContributions.forEach((c, idx) => {
      const base = c.ceiling !== undefined ? Math.min(result.assietteCotisations, c.ceiling) : result.assietteCotisations;
      const montant = result.detailCotisationsPatronales[idx]?.montant ?? 0;
      const code = idx === 0 ? '540' : idx === 1 ? '555' : String(560 + idx);
      cotisationLines.push({
        code,
        label: c.label,
        base,
        tauxSalarial: 0,
        retenueSalariale: 0,
        tauxPatronal: c.rate,
        retenuePatronaleMoins: montant,
      });
    });

    const netLines = [
      { code: '1010', label: 'Avance sur Salaire', montant: avanceSalaire },
      { code: '1014', label: 'Indemnité Compensatrice/préavis', montant: indCompPreavis },
      { code: '1015', label: 'Acompte sur Salaire', montant: acompteSalaire },
    ];

    const lastDay = new Date(dto.periodYear, dto.periodMonth, 0).getDate();
    const defaultPaymentDate = `${dto.periodYear}-${String(dto.periodMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const congesAcquis = dto.congesAcquis ?? Number(employee.congesAcquis ?? 0);
    const congesPris = dto.congesPris ?? Number(employee.congesPris ?? 0);
    const congesReste = dto.congesReste ?? Math.max(0, Math.round((congesAcquis - congesPris) * 100) / 100);
    const reposAcquis = dto.reposCompAcquis ?? Number(employee.reposCompAcquis ?? 0);
    const reposPris = dto.reposCompPris ?? Number(employee.reposCompPris ?? 0);
    const reposReste = dto.reposCompReste ?? Math.max(0, Math.round((reposAcquis - reposPris) * 100) / 100);

    const details = {
      datePaiement: dto.datePaiement || defaultPaymentDate,
      modePaiement: dto.modePaiement || employee.modePaiement || 'Virement',
      commentaire: dto.commentaire || '',
      reposCompAcquis: reposAcquis,
      reposCompReste: reposReste,
      reposCompPris: reposPris,
      congesAcquis,
      congesReste,
      congesPris,
      datesConges: dto.datesConges || [],
      nombreJours,
      heuresTravaillees: dto.heuresTravaillees ?? nombreJours,
      heuresSup: dto.heuresSup ?? 0,
      avantagesEnNature: dto.avantagesEnNature ?? 0,
      primeAnciennete,
      primeAncienneteBase: baseSalary,
      primeAncienneteTaux,
      heuresSupplementairesForfait: heuresSupForfait,
      indemniteRepresentation: indRepresentation,
      indemniteTransport: indTransport,
      indemniteLogement: indLogement,
      primeRisque,
      taxeDeveloppementLocal: tdl,
      redevanceAudioVisuelle: rav,
      cacIrpp,
      creditFoncierSalarial: creditFoncier,
      avanceSalaire,
      indemniteCompensatricePreavis: indCompPreavis,
      acompteSalaire,
      gainLines,
      cotisationLines,
      netLines,
    };

    const bulletin = this.bulletinRepo.create({
      companyId,
      employeeId: employee.id,
      employeeName: employee.nom,
      periodYear: dto.periodYear,
      periodMonth: dto.periodMonth,
      salaireBase: baseSalary,
      primesImposables: totalPrimesImposables,
      primesNonImposables: totalPrimesNonImposables,
      brut: result.brut,
      detailCotisationsSalariales: result.detailCotisationsSalariales,
      totalCotisationsSalariales: result.totalCotisationsSalariales,
      detailCotisationsPatronales: result.detailCotisationsPatronales,
      totalCotisationsPatronales: result.totalCotisationsPatronales,
      salaireImposable: result.salaireImposable,
      irpp: result.irpp,
      net: finalNet,
      details,
      status: 'BROUILLON',
      createdBy: userId,
    });
    const saved = await this.bulletinRepo.save(bulletin);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'BULLETIN_PAIE_CREATED',
      entityType: 'BulletinPaie',
      entityId: saved.id,
      metadata: { employeeName: employee.nom, periodYear: dto.periodYear, periodMonth: dto.periodMonth },
    });

    return saved;
  }

  /**
   * Valide le bulletin et génère l'écriture comptable correspondante :
   * débit 661 (brut) + 664 (charges patronales) = crédit 422 (net) + 431 (cotisations
   * salariales+patronales à reverser à la CNSS/CNPS) + 447 (IRPP + taxes retenues)
   * + 421 (avances/acomptes éventuels).
   */
  async validateBulletin(
    companyId: string,
    userId: string,
    id: string,
    actorLabel?: string,
  ): Promise<BulletinPaieEntity> {
    const bulletin = await this.bulletinRepo.findOne({ where: { id, companyId } });
    if (!bulletin) throw new NotFoundException('Bulletin introuvable');
    if (bulletin.status === 'VALIDE' || bulletin.status === 'PAYE') {
      throw new BadRequestException('Ce bulletin est déjà validé.');
    }

    const periodLabel = `${String(bulletin.periodMonth).padStart(2, '0')}/${bulletin.periodYear}`;
    const d = (bulletin.details || {}) as Record<string, any>;
    const cotisationsAReverser =
      Math.round((Number(bulletin.totalCotisationsSalariales) + Number(bulletin.totalCotisationsPatronales)) * 100) / 100;
    const totalTaxesSource =
      Math.round(
        (Number(bulletin.irpp) +
          (Number(d.taxeDeveloppementLocal) || 0) +
          (Number(d.redevanceAudioVisuelle) || 0) +
          (Number(d.cacIrpp) || 0) +
          (Number(d.creditFoncierSalarial) || 0)) *
          100,
      ) / 100;
    const totalAvances =
      Math.round(
        ((Number(d.avanceSalaire) || 0) +
          (Number(d.acompteSalaire) || 0) +
          (Number(d.indemniteCompensatricePreavis) || 0)) *
          100,
      ) / 100;

    const lines: Array<{ accountCode: string; accountLabel: string; debit: number; credit: number }> = [
      { accountCode: REMUNERATIONS_ACCOUNT, accountLabel: 'Rémunérations directes', debit: Number(bulletin.brut), credit: 0 },
      { accountCode: CHARGES_SOCIALES_ACCOUNT, accountLabel: 'Charges sociales patronales', debit: Number(bulletin.totalCotisationsPatronales), credit: 0 },
      { accountCode: PERSONNEL_ACCOUNT, accountLabel: bulletin.employeeName, debit: 0, credit: Number(bulletin.net) },
      { accountCode: SECURITE_SOCIALE_ACCOUNT, accountLabel: 'Sécurité sociale (CNSS/CNPS)', debit: 0, credit: cotisationsAReverser },
      { accountCode: RETENUE_SOURCE_ACCOUNT, accountLabel: 'IRPP & impôts retenus à la source', debit: 0, credit: totalTaxesSource },
    ];
    if (totalAvances > 0) {
      lines.push({
        accountCode: AVANCES_PERSONNEL_ACCOUNT,
        accountLabel: 'Avances et acomptes personnel',
        debit: 0,
        credit: totalAvances,
      });
    }

    const entry = await this.accountingService.createJournalEntry(companyId, userId, {
      date: `${bulletin.periodYear}-${String(bulletin.periodMonth).padStart(2, '0')}-28`,
      journalType: 'SALAIRES',
      wording: `Paie ${bulletin.employeeName} — ${periodLabel}`,
      pieceNumber: `PAIE-${bulletin.periodYear}${String(bulletin.periodMonth).padStart(2, '0')}-${bulletin.employeeName.slice(0, 6)}`,
      lines,
    });

    bulletin.status = 'VALIDE';
    bulletin.validatedAt = new Date();
    bulletin.validatedBy = actorLabel || userId;
    bulletin.paymentMethod = String(d.modePaiement || 'Virement');
    bulletin.journalEntryId = entry.id;
    const saved = await this.bulletinRepo.save(bulletin);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'BULLETIN_PAIE_VALIDE',
      entityType: 'BulletinPaie',
      entityId: saved.id,
      metadata: { employeeName: bulletin.employeeName, periodLabel, net: bulletin.net },
    });

    return saved;
  }

  async markBulletinPaid(
    companyId: string,
    userId: string,
    id: string,
    actorLabel?: string,
    paymentMethod?: string,
  ): Promise<BulletinPaieEntity> {
    const bulletin = await this.bulletinRepo.findOne({ where: { id, companyId } });
    if (!bulletin) throw new NotFoundException('Bulletin introuvable');
    if (bulletin.status === 'BROUILLON') {
      throw new BadRequestException('Validez d’abord le bulletin avant de le marquer comme payé.');
    }
    if (bulletin.status === 'PAYE') {
      return bulletin;
    }

    const d = (bulletin.details || {}) as Record<string, any>;
    bulletin.status = 'PAYE';
    bulletin.paidAt = new Date();
    bulletin.paidBy = actorLabel || userId;
    bulletin.paymentMethod = paymentMethod?.trim() || bulletin.paymentMethod || String(d.modePaiement || 'Virement');
    const saved = await this.bulletinRepo.save(bulletin);

    const periodLabel = `${String(bulletin.periodMonth).padStart(2, '0')}/${bulletin.periodYear}`;
    await this.auditLogService.log({
      companyId,
      userId,
      action: 'BULLETIN_PAIE_PAYE',
      entityType: 'BulletinPaie',
      entityId: saved.id,
      metadata: { employeeName: bulletin.employeeName, periodLabel, net: bulletin.net, paymentMethod: bulletin.paymentMethod },
    });

    return saved;
  }

  async deleteDraftBulletin(companyId: string, userId: string, id: string): Promise<{ deleted: boolean }> {
    const bulletin = await this.bulletinRepo.findOne({ where: { id, companyId } });
    if (!bulletin) throw new NotFoundException('Bulletin introuvable');
    if (bulletin.status !== 'BROUILLON') {
      throw new BadRequestException('Seul un bulletin en brouillon peut être supprimé ou réinitialisé.');
    }
    await this.bulletinRepo.remove(bulletin);
    await this.auditLogService.log({
      companyId,
      userId,
      action: 'BULLETIN_PAIE_DELETED',
      entityType: 'BulletinPaie',
      entityId: id,
      metadata: { employeeName: bulletin.employeeName, periodMonth: bulletin.periodMonth, periodYear: bulletin.periodYear },
    });
    return { deleted: true };
  }
}
