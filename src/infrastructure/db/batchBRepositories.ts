import { GoalSchema, MilestoneSchema, NoteSchema, type Goal, type Milestone, type Note } from '@/domain/models/batchB';
import type { NazmliDatabase } from './nazmliDb';

const makeId=(prefix:string)=>`${prefix}-${typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`}`;

export class NoteRepository {
  constructor(private db:NazmliDatabase){}
  getAll(){return this.db.notes.orderBy('updatedAt').reverse().toArray()}
  async put(note:Omit<Note,'createdAt'|'updatedAt'>&Partial<Pick<Note,'createdAt'|'updatedAt'>>){const now=Date.now();const value=NoteSchema.parse({...note,createdAt:note.createdAt??now,updatedAt:now});await this.db.notes.put(value);return value}
  async delete(id:string){await this.db.notes.delete(id)}
}
export class GoalRepository {
  constructor(private db:NazmliDatabase){}
  getAll(){return this.db.goals.orderBy('createdAt').reverse().toArray()}
  async put(goal:Omit<Goal,'createdAt'|'updatedAt'>&Partial<Pick<Goal,'createdAt'|'updatedAt'>>){const now=Date.now();const value=GoalSchema.parse({...goal,createdAt:goal.createdAt??now,updatedAt:now});await this.db.goals.put(value);return value}
  async delete(id:string){await this.db.goals.delete(id)}
  createMilestone(title:string){return MilestoneSchema.parse({id:makeId('milestone'),title,completed:false,completedAt:null,createdAt:Date.now()})}
  async toggleMilestone(goal:Goal,milestoneId:string){const milestones:Milestone[]=goal.milestones.map(m=>m.id===milestoneId?{...m,completed:!m.completed,completedAt:!m.completed?Date.now():null}:m);return this.put({...goal,milestones,completed:milestones.length>0&&milestones.every(m=>m.completed)})}
}
export {makeId as makeBatchBId};
