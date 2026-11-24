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
  created_at: string
}

export type Log = {
  id: string
  user_id: string
  project_id: string | null
  title: string
  question: string
  created_at: string
}

export type Badge = { id: string; name: string; image_url: string | null; description: string }
export type UserBadge = { user_id: string; badge_id: string; earned_at: string }

export type Module = {
  id: string
  title: string
  level: ModuleLevel
  topic: string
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
export type LessonPrerequisite = { lesson_id: string; requires_id: string }
export type LessonProgress = { user_id: string; lesson_id: string; completed_at: string }

export type Class = { id: string; mentor_id: string; name: string; description: string; created_at: string }
export type ClassMember = { class_id: string; student_id: string; added_at: string }
export type ClassModule = { class_id: string; module_id: string; assigned_at: string }

/** A star in Your Space, earned by completing a module. Position is in the 1920×1080 frame. */
export type UserStar = { user_id: string; module_id: string; x: number; y: number; earned_at: string }

export type UserConcept = { user_id: string; concept_id: string; status: ConceptStatus; updated_at: string }
export type UserSkill = { user_id: string; skill: string; created_at: string }

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, Pick<Profile, 'id'> & Partial<Profile>>
      user_skills: Table<UserSkill, { skill: string; user_id?: string; created_at?: string }>
      projects: Table<Project, { name: string } & Partial<Omit<Project, 'name'>>>
      logs: Table<Log, { title: string } & Partial<Omit<Log, 'title'>>>
      badges: Table<Badge, Partial<Badge> & { id: string; name: string }>
      user_badges: Table<UserBadge, { badge_id: string; user_id?: string; earned_at?: string }>
      modules: Table<Module, Partial<Module>>
      enrollments: Table<Enrollment, { module_id: string; user_id?: string; last_lesson_id?: string | null; last_opened_at?: string | null }>
      module_favorites: Table<ModuleFavorite, { module_id: string; user_id?: string; created_at?: string }>
      concepts: Table<Concept, Concept>
      user_concepts: Table<UserConcept, { concept_id: string } & Partial<Omit<UserConcept, 'concept_id'>>>
      module_lessons: Table<ModuleLesson, { module_id: string } & Partial<Omit<ModuleLesson, 'module_id'>>>
      lesson_prerequisites: Table<LessonPrerequisite, LessonPrerequisite>
      lesson_progress: Table<LessonProgress, { lesson_id: string; user_id?: string; completed_at?: string }>
      classes: Table<Class, { name: string } & Partial<Omit<Class, 'name'>>>
      class_members: Table<ClassMember, { class_id: string; student_id: string; added_at?: string }>
      user_stars: Table<UserStar, UserStar>
      class_modules: Table<ClassModule, { class_id: string; module_id: string; assigned_at?: string }>
    }
    Views: Record<never, never>
    Functions: {
      load_demo_data: { Args: Record<string, never>; Returns: undefined }
      add_student_by_email: { Args: { p_class: string; p_email: string }; Returns: Profile }
      unenroll_module: { Args: { p_module: string }; Returns: undefined }
    }
    Enums: {
      module_level: ModuleLevel
      concept_status: ConceptStatus
      user_role: UserRole
    }
    CompositeTypes: Record<never, never>
  }
}
