import type { Answer, QuestionData, QuestionType, Stage } from './questions.ts'

// Types for the Supabase schema in supabase/migrations.
// Hand-written to match the SQL; once the project is linked you can regenerate with:
//   npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts

export type ModuleLevel = 'Beginner' | 'Intermediate' | 'Advanced'
export type ConceptStatus = 'learning' | 'mastered'
export type UserRole = 'student' | 'mentor'
export type ModuleStatus = 'draft' | 'published'
/** A TipTap/ProseMirror JSON document. */
export type RichDoc = { type: 'doc'; content?: unknown[] }
export type StarStyle = 'rg-sm' | 'rg-lg' | 'ms-sm' | 'bms-sm' | 'bms-lg' | 'plain-a' | 'plain-b'

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type Profile = {
  id: string
  full_name: string
  school: string
  grade: string
  avatar_url: string | null
  role: UserRole
  email: string
  created_at: string
  updated_at: string
}

export type Project = {
  id: string
  user_id: string
  name: string
  description: string | null
  tags: string[]
  cover_url: string | null
  featured: boolean
  /** Pinned projects sort above the rest in Notebooks. */
  pinned: boolean
  /** Archived projects are hidden from the main Projects grid. */
  archived: boolean
  created_at: string
}

export type Log = {
  id: string
  user_id: string
  project_id: string | null
  title: string
  question: string
  /** Pinned logs sort above the rest in Notebooks. */
  pinned: boolean
  /** Archived logs are hidden from the main Logs list. */
  archived: boolean
  created_at: string
}

export type LogTutorTurn = {
  id: string
  log_id: string
  question: string
  answer: string
  attachment_name: string | null
  attachment_text: string | null
  created_at: string
}

export type Badge = { id: string; name: string; image_url: string | null; description: string }
export type UserBadge = { user_id: string; badge_id: string; earned_at: string }

export type Module = {
  id: string
  title: string
  level: ModuleLevel
  /** Display text for `topics`, joined with " · ". */
  topic: string
  topics: string[]
  skills: string
  step_count: number
  badge_id: string | null
  sort_order: number
  created_by: string | null
  status: ModuleStatus
  description: RichDoc | null
  updated_at: string
}

export type Enrollment = {
  user_id: string
  module_id: string
  completed_steps: number
  enrolled_at: string
  completed_at: string | null
  last_lesson_id: string | null
  last_opened_at: string | null
}

export type ModuleFavorite = { user_id: string; module_id: string; created_at: string }

export type Concept = {
  id: string
  name: string
  x: number
  y: number
  label_y: number
  style: StarStyle
  sort_order: number
}

export type ModuleLesson = {
  id: string
  module_id: string
  title: string
  content: RichDoc | null
  x: number
  y: number
  position: number
  created_at: string
  updated_at: string
}
export type ModuleRelationKind = 'prerequisite' | 'related'
/** `prerequisite`: module_id requires other_id. `related`: the two are related (undirected). */
export type ModuleRelation = { module_id: string; other_id: string; kind: ModuleRelationKind; created_at: string }

export type LessonPrerequisite = { lesson_id: string; requires_id: string }
export type ModulePlugin = {
  id: string
  module_id: string
  lesson_id: string | null
  plugin_key: 'scribby-do'
  guide: string
}
export type LessonProgress = { user_id: string; lesson_id: string; completed_at: string }

export type Class = { id: string; mentor_id: string; name: string; subject: string; description: string; created_at: string }
export type ClassMember = { class_id: string; student_id: string; added_at: string }
export type ClassModule = { class_id: string; module_id: string; assigned_at: string }

/** A star in Your Space, earned by completing a module. Position is in the 1920×1080 frame. */
export type UserStar = {
  user_id: string
  module_id: string
  x: number
  y: number
  earned_at: string
  /** False until the app has arranged this star in the constellation. */
  placed: boolean
}

/** A progression-ladder question (see lib/questions.ts for stages, types and `data`). */
export type RecallCard = {
  id: string
  module_id: string
  category: string
  stage: Stage
  type: QuestionType
  prompt: string
  data: QuestionData
  position: number
  created_at: string
}
export type RecallResponse = {
  id: string
  user_id: string
  module_id: string
  card_key: string
  answer: string
  answered_at: string
  stage: Stage
  correct: boolean
  response: Answer | null
  /** Active time spent on this question, for mentors (null for answers saved before the timer). */
  time_ms: number | null
}

/** Active seconds a student has spent on a lesson page (mentor insight). */
export type LessonTime = { user_id: string; lesson_id: string; seconds: number; updated_at: string }

export type UserConcept = { user_id: string; concept_id: string; status: ConceptStatus; updated_at: string }
export type UserSkill = { user_id: string; skill: string; created_at: string }

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, Pick<Profile, 'id'> & Partial<Profile>>
      user_skills: Table<UserSkill, { skill: string; user_id?: string; created_at?: string }>
      projects: Table<Project, { name: string } & Partial<Omit<Project, 'name'>>>
      logs: Table<Log, { title: string } & Partial<Omit<Log, 'title'>>>
      log_tutor_turns: Table<LogTutorTurn, Omit<LogTutorTurn, 'created_at'>>
      badges: Table<Badge, Partial<Badge> & { id: string; name: string }>
      user_badges: Table<UserBadge, { badge_id: string; user_id?: string; earned_at?: string }>
      modules: Table<Module, Partial<Module>>
      enrollments: Table<Enrollment, { module_id: string; user_id?: string; last_lesson_id?: string | null; last_opened_at?: string | null }>
      module_favorites: Table<ModuleFavorite, { module_id: string; user_id?: string; created_at?: string }>
      concepts: Table<Concept, Concept>
      user_concepts: Table<UserConcept, { concept_id: string } & Partial<Omit<UserConcept, 'concept_id'>>>
      module_lessons: Table<ModuleLesson, { module_id: string } & Partial<Omit<ModuleLesson, 'module_id'>>>
      lesson_prerequisites: Table<LessonPrerequisite, LessonPrerequisite>
      module_plugins: Table<ModulePlugin, Omit<ModulePlugin, 'id'>, Pick<ModulePlugin, 'guide'>>
      module_relations: Table<ModuleRelation, Omit<ModuleRelation, 'created_at'> & { created_at?: string }>
      lesson_progress: Table<LessonProgress, { lesson_id: string; user_id?: string; completed_at?: string }>
      classes: Table<Class, { name: string } & Partial<Omit<Class, 'name'>>>
      class_members: Table<ClassMember, { class_id: string; student_id: string; added_at?: string }>
      user_stars: Table<UserStar, UserStar>
      recall_cards: Table<RecallCard, { module_id: string } & Partial<Omit<RecallCard, 'module_id'>>>
      recall_responses: Table<
        RecallResponse,
        {
          module_id: string
          card_key: string
          answer: string
          stage: Stage
          correct: boolean
          response: Answer
          time_ms?: number | null
        }
      >
      lesson_time: Table<LessonTime, { lesson_id: string; seconds: number }>
      class_modules: Table<ClassModule, { class_id: string; module_id: string; assigned_at?: string }>
    }
    Views: Record<never, never>
    Functions: {
      load_demo_data: { Args: Record<string, never>; Returns: undefined }
      tutor_curriculum: {
        Args: { p_lesson: string | null; p_query: string }
        Returns: {
          module_id: string
          module_title: string
          lesson_title: string
          lesson_text: string
          completed_steps: number
          total_steps: number
        }[]
      }
      add_student_by_email: { Args: { p_class: string; p_email: string }; Returns: Profile }
      unenroll_module: { Args: { p_module: string }; Returns: undefined }
      add_lesson_time: { Args: { p_lesson: string; p_seconds: number }; Returns: undefined }
      save_star_positions: { Args: { p: { module_id: string; x: number; y: number }[] }; Returns: undefined }
    }
    Enums: {
      module_level: ModuleLevel
      concept_status: ConceptStatus
      user_role: UserRole
    }
    CompositeTypes: Record<never, never>
  }
}
