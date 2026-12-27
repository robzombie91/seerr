import { User } from '@server/entity/User';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

@Entity('hidden_series')
export class HiddenSeries {
  @PrimaryColumn('integer')
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user: User;

  @PrimaryColumn('integer')
  tmdbId: number;

  @Column('text')
  title: string;

  @Column('text', { nullable: true })
  year: string | null;
}
