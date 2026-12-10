import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Unique, Index } from 'typeorm';
import { UserRole } from './user.entity';

@Entity('user_companies')
@Unique(['userId', 'companyId'])
export class UserCompanyEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  userId: string;

  @Index()
  @Column()
  companyId: string;

  @Column({ type: 'simple-enum', enum: ['ADMIN', 'COMPTABLE', 'GESTIONNAIRE', 'LECTEUR'], default: 'ADMIN' })
  role: UserRole;

  @CreateDateColumn()
  createdAt: Date;
}

