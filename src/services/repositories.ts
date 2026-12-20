import type {
  ActivityDay,
  Annotation,
  ChatMessage,
  Collection,
  Conversation,
  Id,
  NewPaper,
  Paper,
} from '../types/domain'

/** Async storage contracts shared by the browser and desktop shell. */
export interface PaperRepository {
  list(): Promise<Paper[]>
  add(paper: NewPaper, file?: Blob): Promise<Paper>
  attachPdf(id: Id, file: File): Promise<void>
  update(id: Id, patch: Partial<NewPaper>): Promise<void>
  remove(id: Id): Promise<void>
}

export interface CollectionRepository {
  list(): Promise<Collection[]>
}

export interface AnnotationRepository {
  list(): Promise<Annotation[]>
  add(annotation: Omit<Annotation, 'id' | 'createdAt'>): Promise<Annotation>
  remove(id: Id): Promise<void>
}

export interface ConversationRepository {
  list(): Promise<Conversation[]>
  save(conversation: Conversation): Promise<void>
  replaceNotice(conversationId: Id, noticeId: Id, reply: ChatMessage): Promise<void>
  remove(id: Id): Promise<void>
}

export interface ActivityRepository {
  list(): Promise<ActivityDay[]>
  visit(paperId: Id, page: number): Promise<void>
}

export interface DataStore {
  papers: PaperRepository
  collections: CollectionRepository
  annotations: AnnotationRepository
  conversations: ConversationRepository
  activity: ActivityRepository
  files: { get(paperId: Id): Promise<Blob | null> }
  ocr: {
    get(paperId: Id, page: number): Promise<string | undefined>
    save(paperId: Id, page: number, text: string): Promise<void>
  }
  clear(): Promise<void>
  exportBackup(): Promise<Blob>
  importBackup(file: Blob): Promise<void>
  subscribe(listener: () => void): () => void
}
