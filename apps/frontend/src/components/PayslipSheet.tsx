import React from 'react';
import {
  BulletinPaie,
  Company,
  Employee,
  PayslipCotisationLine,
  PayslipGainLine,
  PayslipNetLine,
} from '@financepro/shared';

interface PayslipSheetProps {
  bulletin: BulletinPaie;
  employee?: Employee | null;
  company?: Company | null;
  allBulletins?: BulletinPaie[];
}

function fmtInt(n: number | undefined | null): string {
  if (n === undefined || n === null || Number.isNaN(Number(n))) return '';
  return Math.round(Number(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function fmtDec(n: number | undefined | null, decimals = 2): string {
  if (n === undefined || n === null || Number.isNaN(Number(n))) return '';
  const fixed = Number(n).toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  return `${intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${decPart}`;
}

function fmtDateShort(iso?: string): string {
  if (!iso) return '';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(-2)}`;
}

function computeAnciennete(dateEmbauche?: string, year?: number, month?: number): string {
  if (!dateEmbauche || !year || !month) return '';
  const start = new Date(dateEmbauche);
  if (Number.isNaN(start.getTime())) return '';
  const lastDay = new Date(year, month, 0).getDate();
  const end = new Date(year, month - 1, lastDay);
  let totalMonths = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  if (totalMonths < 0) totalMonths = 0;
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return `${years} an(s) et ${months} mois`;
}

export const PayslipSheet: React.FC<PayslipSheetProps> = ({
  bulletin,
  employee,
  company,
  allBulletins = [],
}) => {
  const d = bulletin.details || {};
  const lastDay = new Date(bulletin.periodYear, bulletin.periodMonth, 0).getDate();
  const mm = String(bulletin.periodMonth).padStart(2, '0');
  const yy = String(bulletin.periodYear).slice(-2);
  const periodStartStr = `01/${mm}/${yy}`;
  const periodEndStr = `${String(lastDay).padStart(2, '0')}/${mm}/${yy}`;
  const paymentDateStr = d.datePaiement ? fmtDateShort(d.datePaiement) : periodEndStr;
  const paymentMethod = d.modePaiement || employee?.modePaiement || 'Virement';
  const ancienneteStr = computeAnciennete(employee?.dateEmbauche, bulletin.periodYear, bulletin.periodMonth);

  const reposAcquis = Number(d.reposCompAcquis ?? employee?.reposCompAcquis ?? 0);
  const reposPris = Number(d.reposCompPris ?? employee?.reposCompPris ?? 0);
  const reposReste = Number(d.reposCompReste ?? Math.max(0, reposAcquis - reposPris));

  const congAcquis = Number(d.congesAcquis ?? employee?.congesAcquis ?? 0);
  const congPris = Number(d.congesPris ?? employee?.congesPris ?? 0);
  const congReste = Number(d.congesReste ?? Math.max(0, congAcquis - congPris));

  const datesConges = Array.isArray(d.datesConges) ? d.datesConges : [];

  const gainLines: PayslipGainLine[] =
    Array.isArray(d.gainLines) && d.gainLines.length > 0
      ? d.gainLines
      : [
          {
            code: '5',
            label: 'Salaire Mensuel',
            nombre: Number(employee?.horaire ?? 30),
            base: Number(bulletin.salaireBase) / Math.max(Number(employee?.horaire ?? 30), 1),
            gain: Number(bulletin.salaireBase),
          },
          ...(Number(bulletin.primesImposables) > 0
            ? [{ code: '15', label: 'Primes imposables', gain: Number(bulletin.primesImposables) }]
            : []),
          ...(Number(bulletin.primesNonImposables) > 0
            ? [{ code: '115', label: 'Indemnités non imposables', gain: Number(bulletin.primesNonImposables) }]
            : []),
        ];

  const cotisationLines: PayslipCotisationLine[] =
    Array.isArray(d.cotisationLines) && d.cotisationLines.length > 0
      ? d.cotisationLines
      : [
          ...(bulletin.detailCotisationsSalariales || []).map((c, idx) => ({
            code: idx === 0 ? '520' : String(521 + idx),
            label: c.label,
            base: c.base ?? Number(bulletin.salaireBase) + Number(bulletin.primesImposables),
            tauxSalarial: c.rate,
            retenueSalariale: Number(c.montant),
            tauxPatronal: 0,
            retenuePatronaleMoins: 0,
          })),
          {
            code: '525',
            label: 'IRPP',
            retenueSalariale: Number(bulletin.irpp),
            retenuePatronaleMoins: 0,
          },
          ...(bulletin.detailCotisationsPatronales || []).map((c, idx) => ({
            code: idx === 0 ? '540' : idx === 1 ? '555' : String(560 + idx),
            label: c.label,
            base: c.base ?? Number(bulletin.salaireBase) + Number(bulletin.primesImposables),
            tauxSalarial: 0,
            retenueSalariale: 0,
            tauxPatronal: c.rate,
            retenuePatronaleMoins: Number(c.montant),
          })),
        ];

  const netLines: PayslipNetLine[] =
    Array.isArray(d.netLines) && d.netLines.length > 0
      ? d.netLines
      : [
          { code: '1010', label: 'Avance sur Salaire', montant: 0 },
          { code: '1014', label: 'Indemnité Compensatrice/préavis', montant: 0 },
          { code: '1015', label: 'Acompte sur Salaire', montant: 0 },
        ];

  const totalRetSal = cotisationLines.reduce((s, c) => s + (Number(c.retenueSalariale) || 0), 0);
  const totalRetPat = cotisationLines.reduce((s, c) => s + (Number(c.retenuePatronaleMoins) || 0), 0);

  const periodHeures = Number(d.heuresTravaillees ?? d.nombreJours ?? employee?.horaire ?? 30);
  const periodHeuresSup = Number(d.heuresSup ?? 0);
  const periodAvantages = Number(d.avantagesEnNature ?? 0);

  // Cumuls annuels (somme des bulletins du salarié sur la même année jusqu'au mois courant)
  const sameYearBulletins = allBulletins.filter(
    (b) =>
      b.employeeId === bulletin.employeeId &&
      b.periodYear === bulletin.periodYear &&
      b.periodMonth <= bulletin.periodMonth,
  );
  const ytdSource = sameYearBulletins.length > 0 ? sameYearBulletins : [bulletin];
  const ytd = ytdSource.reduce(
    (acc, b) => {
      const bd = b.details || {};
      const extraTaxes =
        (Number(bd.taxeDeveloppementLocal) || 0) +
        (Number(bd.redevanceAudioVisuelle) || 0) +
        (Number(bd.cacIrpp) || 0) +
        (Number(bd.creditFoncierSalarial) || 0);
      acc.brut += Number(b.brut) || 0;
      acc.netImposable += Number(b.salaireImposable) || 0;
      acc.chargesSalariales += (Number(b.totalCotisationsSalariales) || 0) + (Number(b.irpp) || 0) + extraTaxes;
      acc.chargesPatronales += Number(b.totalCotisationsPatronales) || 0;
      acc.heuresTravaillees += Number(bd.heuresTravaillees ?? bd.nombreJours ?? employee?.horaire ?? 30) || 0;
      acc.heuresSup += Number(bd.heuresSup) || 0;
      acc.avantagesEnNature += Number(bd.avantagesEnNature) || 0;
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

  const civilite = employee?.civilite || 'M.';
  const employeeFullName = (employee?.nom || bulletin.employeeName || '').toUpperCase();
  const companyName = (company?.legalName || company?.name || 'ENTREPRISE').toUpperCase();

  return (
    <div
      id="melo-payslip-print-area"
      className="bg-white text-[#111827] mx-auto select-text"
      style={{
        fontFamily: 'Arial, Helvetica, sans-serif',
        width: '100%',
        maxWidth: '794px',
        padding: '18px 20px 14px',
        fontSize: '10.5px',
        lineHeight: 1.3,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          body * { visibility: hidden !important; }
          #melo-payslip-print-area,
          #melo-payslip-print-area * { visibility: visible !important; }
          #melo-payslip-print-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* ─── ZONE 1 : EN-TÊTE (Société à gauche + Grille Période/Salarié à droite) ─── */}
      <div className="grid grid-cols-12 border border-[#4B5563]">
        {/* Colonne gauche : Société */}
        <div className="col-span-3 border-r border-[#4B5563] flex flex-col justify-between">
          <div>
            <div
              className="text-center font-bold uppercase tracking-wide py-1 border-b border-[#4B5563] text-[12px]"
              style={{ backgroundColor: '#B7D3B7' }}
            >
              BULLETIN DE PAIE
            </div>
            <div className="px-2 pt-1.5 pb-1 space-y-0.5 text-[9.5px]">
              <div className="font-bold text-[#111827] leading-tight">{companyName}</div>
              {company?.address && <div className="text-[#374151] leading-tight">{company.address}</div>}
              {(company?.city || company?.country) && (
                <div className="text-[#374151] pt-1">
                  {[company?.city, company?.country].filter(Boolean).join(', ')}
                </div>
              )}
            </div>
          </div>
          <div className="px-2 pb-1.5 pt-2 text-[9px] text-[#111827] space-y-0.5">
            <div>
              <span>N° SIRET </span>
              <span className="font-semibold">{company?.rccm || company?.nif || company?.taxNumber || ''}</span>
            </div>
            <div>
              <span>APE / NAF : </span>
              <span>{company?.sector || ''}</span>
            </div>
          </div>
        </div>

        {/* Colonne droite : Période + Classification */}
        <div className="col-span-9 flex flex-col">
          {/* Ligne 1 : Période & Paiement */}
          <div className="grid grid-cols-2 border-b border-[#4B5563] text-[9.5px]">
            <div className="py-1 px-2 text-center border-r border-[#4B5563]">
              Période du <span className="font-semibold">{periodStartStr}</span>&nbsp;&nbsp;&nbsp;au&nbsp;&nbsp;&nbsp;
              <span className="font-semibold">{periodEndStr}</span>
            </div>
            <div className="py-1 px-2 text-center">
              Paiement le <span className="font-semibold">{paymentDateStr}</span>&nbsp;&nbsp;&nbsp;par :{' '}
              <span className="font-semibold">{paymentMethod}</span>
            </div>
          </div>

          {/* Ligne 2 : Matricule | Niveau | Coefficient | Indice | Ancienneté | N° Sécurité Sociale */}
          <div className="grid grid-cols-12 border-b border-[#4B5563] text-[9px]">
            <div className="col-span-2 border-r border-[#4B5563] px-1 py-1 text-center">
              <div className="text-[#374151]">Matricule</div>
              <div className="font-bold text-[10px] mt-0.5">{employee?.matricule || '—'}</div>
            </div>
            <div className="col-span-1 border-r border-[#4B5563] px-1 py-1 text-center">
              <div className="text-[#374151]">Niveau</div>
              <div className="font-bold text-[10px] mt-0.5">{employee?.niveau || ''}</div>
            </div>
            <div className="col-span-2 border-r border-[#4B5563] px-1 py-1 text-center">
              <div className="text-[#374151]">Coefficient</div>
              <div className="font-bold text-[10px] mt-0.5">{employee?.coefficient || ''}</div>
            </div>
            <div className="col-span-1 border-r border-[#4B5563] px-1 py-1 text-center">
              <div className="text-[#374151]">Indice</div>
              <div className="font-bold text-[10px] mt-0.5">{employee?.indice || ''}</div>
            </div>
            <div className="col-span-3 border-r border-[#4B5563] px-1 py-1 text-center">
              <div className="text-[#374151]">Ancienneté</div>
              <div className="font-bold text-[9.5px] mt-0.5">{ancienneteStr || '—'}</div>
            </div>
            <div className="col-span-3 px-1 py-1 text-center">
              <div className="text-[#374151]">N° de Sécurité Sociale</div>
              <div className="font-bold text-[9.5px] mt-0.5">{employee?.numeroCNSS || ''}</div>
            </div>
          </div>

          {/* Ligne 3 : Catégorie | Emploi occupé | Département */}
          <div className="grid grid-cols-12 border-b border-[#4B5563] text-[9px]">
            <div className="col-span-4 border-r border-[#4B5563] px-1.5 py-1 text-center">
              <div className="text-[#374151]">Catégorie</div>
              <div className="font-bold text-[10px] mt-0.5">{employee?.categorie || ''}</div>
            </div>
            <div className="col-span-4 border-r border-[#4B5563] px-1.5 py-1 text-center">
              <div className="text-[#374151]">Emploi occupé</div>
              <div className="font-bold text-[9.5px] uppercase mt-0.5">{employee?.poste || ''}</div>
            </div>
            <div className="col-span-4 px-1.5 py-1 text-center">
              <div className="text-[#374151]">Département</div>
              <div className="font-bold text-[9.5px] mt-0.5">{employee?.departement || ''}</div>
            </div>
          </div>

          {/* Ligne 4 : Qualification | Horaire | CCN */}
          <div className="grid grid-cols-12 text-[9px] flex-1">
            <div className="col-span-2 border-r border-[#4B5563] px-1 py-1 text-center">
              <div className="text-[#374151]">Qualification</div>
              <div className="font-bold text-[9.5px] mt-0.5">{employee?.qualification || ''}</div>
            </div>
            <div className="col-span-2 border-r border-[#4B5563] px-1 py-1 text-center">
              <div className="text-[#374151]">Horaire</div>
              <div className="font-bold text-[10px] mt-0.5">
                {fmtDec(Number(d.nombreJours ?? employee?.horaire ?? 30), 2)}
              </div>
            </div>
            <div className="col-span-8 px-2 py-1.5 text-left text-[9.5px]">
              {employee?.conventionCollective || 'CCN CONVENTION COLLECTIVE DU COMMERCE'}
            </div>
          </div>
        </div>
      </div>

      {/* ─── ZONE 2 : CONGÉS À GAUCHE + ENCADRÉ VERT SALARIÉ À DROITE ─── */}
      <div className="grid grid-cols-12 border-x border-b border-[#4B5563]">
        {/* Gauche (5 cols) */}
        <div className="col-span-5 border-r border-[#4B5563] flex flex-col">
          {/* Espace vide haut (aligné au modèle) */}
          <div className="grid grid-cols-12 h-14 border-b border-[#4B5563]">
            <div className="col-span-7 border-r border-[#4B5563]" />
            <div className="col-span-5" />
          </div>

          {/* Tableau Repos comp. & Congés */}
          <table className="w-full border-collapse text-[9px] border-b border-[#4B5563]">
            <thead>
              <tr className="text-[#374151]">
                <th className="w-[28%] border-r border-[#4B5563] font-normal py-0.5 px-1 text-left" />
                <th className="w-[24%] border-r border-[#4B5563] font-normal py-0.5 px-1 text-center">Acquis</th>
                <th className="w-[28%] border-r border-[#4B5563] font-normal py-0.5 px-1 text-center">
                  Reste à prendre
                </th>
                <th className="w-[20%] font-normal py-0.5 px-1 text-center">Pris</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border-r border-[#4B5563] py-0.5 px-1.5">Repos comp.</td>
                <td className="border-r border-[#4B5563] py-0.5 px-1.5 text-right tabular-nums">
                  {fmtDec(reposAcquis)}
                </td>
                <td className="border-r border-[#4B5563] py-0.5 px-1.5 text-right tabular-nums">
                  {fmtDec(reposReste)}
                </td>
                <td className="py-0.5 px-1.5 text-right tabular-nums">{fmtDec(reposPris)}</td>
              </tr>
              <tr>
                <td className="border-r border-[#4B5563] py-0.5 px-1.5">Congés</td>
                <td className="border-r border-[#4B5563] py-0.5 px-1.5 text-right tabular-nums">
                  {fmtDec(congAcquis)}
                </td>
                <td className="border-r border-[#4B5563] py-0.5 px-1.5 text-right tabular-nums">
                  {fmtDec(congReste)}
                </td>
                <td className="py-0.5 px-1.5 text-right tabular-nums">{fmtDec(congPris)}</td>
              </tr>
            </tbody>
          </table>

          {/* Dates de congés */}
          <div className="px-1.5 py-1 text-[8.5px] text-[#374151] grid grid-cols-4 gap-1">
            <div>Dates de congés :</div>
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="space-y-0.5">
                <div>du {fmtDateShort(datesConges[idx]?.du)}</div>
                <div>au {fmtDateShort(datesConges[idx]?.au)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Droite (7 cols) : Encadré vert sauge Salarié */}
        <div
          className="col-span-7 px-7 py-6 flex flex-col justify-start"
          style={{ backgroundColor: '#B7D3B7' }}
        >
          <div className="text-[11px] font-bold text-[#111827] tracking-wide">
            <span>{civilite}</span>
            <span className="inline-block w-6" />
            <span>{employeeFullName}</span>
          </div>
          {employee?.adresse && (
            <div className="text-[10px] text-[#111827] mt-2 pl-10">{employee.adresse}</div>
          )}
        </div>
      </div>

      {/* ─── ZONE 3 : COMMENTAIRE ─── */}
      <div className="grid grid-cols-12 border-x border-b border-[#4B5563] min-h-[28px] text-[9.5px]">
        <div className="col-span-9 border-r border-[#4B5563] px-1.5 py-1">
          Commentaire : {d.commentaire || ''}
        </div>
        <div className="col-span-3 px-1.5 py-1" />
      </div>

      {/* ─── ZONE 4 : TABLEAU PRINCIPAL DES RUBRIQUES ─── */}
      <div className="border-x border-b border-[#4B5563] relative">
        <table className="w-full border-collapse text-[9.5px] table-fixed">
          <colgroup>
            <col style={{ width: '5%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '9.5%' }} />
            <col style={{ width: '9.5%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '9.5%' }} />
            <col style={{ width: '9.5%' }} />
          </colgroup>
          <thead>
            <tr className="border-b border-[#4B5563] text-[9px] text-[#111827]">
              <th rowSpan={2} className="border-r border-[#6B7280] py-1 px-1 font-normal text-center">
                N°
              </th>
              <th rowSpan={2} className="border-r border-[#6B7280] py-1 px-1 font-normal text-center">
                Désignation
              </th>
              <th rowSpan={2} className="border-r border-[#6B7280] py-1 px-1 font-normal text-center">
                Nombre
              </th>
              <th rowSpan={2} className="border-r border-[#6B7280] py-1 px-1 font-normal text-center">
                Base
              </th>
              <th colSpan={3} className="border-r border-[#6B7280] pt-0.5 px-1 font-normal text-center">
                Part salariale
              </th>
              <th colSpan={3} className="pt-0.5 px-1 font-normal text-center">
                Part patronale
              </th>
            </tr>
            <tr className="border-b border-[#4B5563] text-[8.5px] text-[#374151]">
              <th className="pb-1 px-1 font-normal text-center">Taux</th>
              <th className="pb-1 px-1 font-normal text-center">Gain</th>
              <th className="border-r border-[#6B7280] pb-1 px-1 font-normal text-center">Retenue</th>
              <th className="pb-1 px-1 font-normal text-center">Taux</th>
              <th className="pb-1 px-1 font-normal text-center">Retenue (+)</th>
              <th className="pb-1 px-1 font-normal text-center">Retenue (-)</th>
            </tr>
          </thead>

          <tbody className="tabular-nums">
            {/* Section A : Éléments de salaire (Gains) */}
            {gainLines.map((g, idx) => (
              <tr key={`g-${idx}`} className="leading-[1.35]">
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{g.code}</td>
                <td className="border-r border-[#6B7280] px-1.5 py-0.5 truncate">{g.label}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {g.nombre !== undefined ? fmtDec(g.nombre, 2) : ''}
                </td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {g.base !== undefined ? fmtDec(g.base, 2) : ''}
                </td>
                <td className="px-1 py-0.5 text-right">
                  {g.taux !== undefined && g.taux > 0 ? fmtDec(g.taux, 3) : ''}
                </td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(g.gain)}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right" />
                <td className="px-1 py-0.5 text-right" />
                <td className="px-1 py-0.5 text-right" />
                <td className="px-1 py-0.5 text-right" />
              </tr>
            ))}

            {/* Total Brut */}
            <tr>
              <td className="border-r border-[#6B7280] py-1.5" />
              <td className="border-r border-[#6B7280] px-1.5 py-1.5 text-center font-semibold">Total Brut</td>
              <td className="border-r border-[#6B7280] py-1.5" />
              <td className="border-r border-[#6B7280] py-1.5" />
              <td className="py-1.5" />
              <td className="border-r border-[#6B7280] px-1 py-1.5 text-right font-bold border-t border-[#111827]">
                {fmtInt(bulletin.brut)}
              </td>
              <td className="border-r border-[#6B7280] py-1.5" />
              <td className="py-1.5" />
              <td className="py-1.5" />
              <td className="py-1.5" />
            </tr>

            {/* Section B : Cotisations & Retenues */}
            {cotisationLines.map((c, idx) => (
              <tr key={`c-${idx}`} className="leading-[1.35]">
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{c.code}</td>
                <td className="border-r border-[#6B7280] px-1.5 py-0.5 truncate">{c.label}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right" />
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {c.base !== undefined && c.base > 0 ? fmtDec(c.base, 2) : ''}
                </td>
                <td className="px-1 py-0.5 text-right">
                  {c.tauxSalarial !== undefined ? fmtDec(c.tauxSalarial, 3) : ''}
                </td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right" />
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {c.retenueSalariale !== undefined ? fmtInt(c.retenueSalariale) : ''}
                </td>
                <td className="px-1 py-0.5 text-right">
                  {c.tauxPatronal !== undefined ? fmtDec(c.tauxPatronal, 3) : ''}
                </td>
                <td className="px-1 py-0.5 text-right">
                  {c.retenuePatronalePlus !== undefined && c.retenuePatronalePlus > 0
                    ? fmtInt(c.retenuePatronalePlus)
                    : ''}
                </td>
                <td className="px-1 py-0.5 text-right">
                  {c.retenuePatronaleMoins !== undefined ? fmtInt(c.retenuePatronaleMoins) : ''}
                </td>
              </tr>
            ))}

            {/* Total Cotisations */}
            <tr>
              <td className="border-r border-[#6B7280] py-1.5" />
              <td className="border-r border-[#6B7280] px-1.5 py-1.5 text-center font-semibold">
                Total Cotisations
              </td>
              <td className="border-r border-[#6B7280] py-1.5" />
              <td className="border-r border-[#6B7280] py-1.5" />
              <td className="py-1.5" />
              <td className="border-r border-[#6B7280] py-1.5 border-t border-[#111827]" />
              <td className="border-r border-[#6B7280] px-1 py-1.5 text-right font-bold border-t border-[#111827]">
                {fmtInt(totalRetSal)}
              </td>
              <td className="py-1.5" />
              <td className="py-1.5" />
              <td className="px-1 py-1.5 text-right font-bold border-t border-[#111827]">
                {fmtInt(totalRetPat)}
              </td>
            </tr>

            {/* Section C : Avances / Indemnités / Acomptes (1010, 1014, 1015) */}
            {netLines.map((n, idx) => (
              <tr key={`n-${idx}`} className="leading-[1.35]">
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{n.code}</td>
                <td className="border-r border-[#6B7280] px-1.5 py-0.5 truncate">{n.label}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5" />
                <td className="border-r border-[#6B7280] px-1 py-0.5" />
                <td className="px-1 py-0.5" />
                <td className="border-r border-[#6B7280] px-1 py-0.5" />
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(n.montant)}</td>
                <td className="px-1 py-0.5" />
                <td className="px-1 py-0.5" />
                <td className="px-1 py-0.5" />
              </tr>
            ))}

            {/* Espace vertical de remplissage (prolonge les lignes de colonnes jusqu'au pied Cumuls, fidèle au format A4) */}
            <tr style={{ height: '140px' }}>
              <td className="border-r border-[#6B7280]" />
              <td className="border-r border-[#6B7280]" />
              <td className="border-r border-[#6B7280]" />
              <td className="border-r border-[#6B7280]" />
              <td />
              <td className="border-r border-[#6B7280]" />
              <td className="border-r border-[#6B7280]" />
              <td />
              <td />
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {/* ─── ZONE 5 : CUMULS (PÉRIODE & ANNÉE) + NET A PAYER ─── */}
      <div className="grid grid-cols-12 border-x border-b border-[#4B5563]">
        {/* Cumuls (10 cols) */}
        <div className="col-span-10 border-r border-[#4B5563]">
          <table className="w-full border-collapse text-[8.5px] table-fixed tabular-nums">
            <thead>
              <tr className="border-b border-[#4B5563] text-[#111827]">
                <th className="w-[10%] border-r border-[#6B7280] py-1.5 px-1 font-normal text-center">Cumuls</th>
                <th className="w-[13%] border-r border-[#6B7280] py-1.5 px-1 font-normal text-center">
                  Salaire brut
                </th>
                <th className="w-[13%] border-r border-[#6B7280] py-1.5 px-1 font-normal text-center">
                  Net Imposable
                </th>
                <th className="w-[13%] border-r border-[#6B7280] py-1.5 px-1 font-normal text-center leading-tight">
                  Charges salariales
                </th>
                <th className="w-[13%] border-r border-[#6B7280] py-1.5 px-1 font-normal text-center leading-tight">
                  Charges patronales
                </th>
                <th className="w-[13%] border-r border-[#6B7280] py-1.5 px-1 font-normal text-center leading-tight">
                  Heures travaillées
                </th>
                <th className="w-[11%] border-r border-[#6B7280] py-1.5 px-1 font-normal text-center">
                  Heures sup.
                </th>
                <th className="w-[14%] py-1.5 px-1 font-normal text-center leading-tight">
                  Avantages en nature
                </th>
              </tr>
            </thead>
            <tbody className="text-[9.5px]">
              <tr>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-left">Période</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(bulletin.brut)}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {fmtInt(bulletin.salaireImposable)}
                </td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(totalRetSal)}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(totalRetPat)}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(periodHeures)}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(periodHeuresSup)}</td>
                <td className="px-1 py-0.5 text-right">{fmtInt(periodAvantages)}</td>
              </tr>
              <tr>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-left">Année</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(ytd.brut)}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(ytd.netImposable)}</td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {fmtInt(ytd.chargesSalariales)}
                </td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {fmtInt(ytd.chargesPatronales)}
                </td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">
                  {fmtInt(ytd.heuresTravaillees)}
                </td>
                <td className="border-r border-[#6B7280] px-1 py-0.5 text-right">{fmtInt(ytd.heuresSup)}</td>
                <td className="px-1 py-0.5 text-right">{fmtInt(ytd.avantagesEnNature)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* NET A PAYER (2 cols) */}
        <div className="col-span-2 flex flex-col">
          <div
            className="text-center font-bold uppercase py-2 border-b border-[#4B5563] text-[10.5px]"
            style={{ backgroundColor: '#B7D3B7' }}
          >
            NET A PAYER
          </div>
          <div className="flex-1 flex items-end justify-end px-2 py-1.5 font-bold text-[13px] tabular-nums text-[#111827]">
            {fmtInt(bulletin.net)}
          </div>
        </div>
      </div>

      {/* ─── ZONE 6 : MENTION LÉGALE EN BAS (SANS "Sage") ─── */}
      <div className="pt-1.5 text-[8.5px] text-[#374151]">
        Pour vous aider à faire valoir vos droits, conservez ce bulletin de paie sans limitation de durée.
      </div>
    </div>
  );
};
