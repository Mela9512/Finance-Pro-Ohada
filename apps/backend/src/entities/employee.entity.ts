import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Unique } from 'typeorm';

export type EmployeeStatus = 'ACTIF' | 'INACTIF';

@Entity('employees')
@Unique(['companyId', 'matricule'])
export class EmployeeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  companyId: string;

  @Column()
  matricule: string;

  @Column()
  nom: string;

  @Column()
  poste: string;

  @Column({ type: 'date' })
  dateEmbauche: string;

  @Column('numeric', { precision: 15, scale: 2 })
  salaireBase: number;

  @Column({ nullable: true })
  numeroCNSS?: string;

  @Column({ type: 'date', nullable: true })
  dateNaissance?: string;

  @Column({ nullable: true, default: 'CDI' })
  typeContrat?: string; // CDI, CDD, STAGE

  @Column({ type: 'date', nullable: true })
  dateFinContrat?: string;

  @Column({ nullable: true, default: 'jours' })
  horaireUnite?: string; // 'jours' | 'heures'

  // ─── Informations complémentaires du bulletin de paie ─────────────────────
  @Column({ nullable: true, default: 'M.' })
  civilite?: string; // M., Mme, Mlle

  @Column({ nullable: true })
  niveau?: string;

  @Column({ nullable: true })
  coefficient?: string;

  @Column({ nullable: true })
  indice?: string;

  @Column({ nullable: true })
  categorie?: string;

  @Column({ nullable: true })
  departement?: string;

  @Column({ nullable: true })
  qualification?: string;

  @Column('numeric', { precision: 10, scale: 2, nullable: true, default: 30 })
  horaire?: number;

  @Column({ nullable: true })
  conventionCollective?: string;

  @Column({ nullable: true, default: 'Virement' })
  modePaiement?: string;

  @Column({ nullable: true })
  adresse?: string;

  @Column('numeric', { precision: 10, scale: 2, nullable: true, default: 0 })
  congesAcquis?: number;

  @Column('numeric', { precision: 10, scale: 2, nullable: true, default: 0 })
  congesPris?: number;

  @Column('numeric', { precision: 10, scale: 2, nullable: true, default: 0 })
  reposCompAcquis?: number;

  @Column('numeric', { precision: 10, scale: 2, nullable: true, default: 0 })
  reposCompPris?: number;

  @Column({ type: 'simple-enum', enum: ['ACTIF', 'INACTIF'], default: 'ACTIF' })
  statut: EmployeeStatus;

  @Column()
  createdBy: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
