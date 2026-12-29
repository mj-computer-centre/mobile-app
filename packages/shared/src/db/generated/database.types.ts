// Database types generated from the linked Supabase project (last on 29 Dec 2026).
// Regenerate after every migration is pushed, then run prettier on the file:
//   pnpm dlx supabase gen types --remote --lang typescript --schema public > packages/shared/src/db/generated/database.types.ts
// When that is not possible (no access to the project) update it by hand: it must match
// supabase/migrations exactly. The generator types the columns of functions that return a table,
// and every function argument, as not null; mappers in src treat the ones that can be null as
// nullable, and a call that passes null for an argument says so where it does.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18';
  };
  public: {
    Tables: {
      ai_image_usage: {
        Row: {
          day: string;
          pictures: number;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          pictures?: number;
        };
        Update: {
          day?: string;
          pictures?: number;
        };
        Relationships: [];
      };
      app_open_days: {
        Row: {
          day: string;
          first_at: string;
          last_at: string;
          on_android: boolean;
          on_web: boolean;
          opens: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          first_at?: string;
          last_at?: string;
          on_android?: boolean;
          on_web?: boolean;
          opens?: number;
          user_id: string;
        };
        Update: {
          day?: string;
          first_at?: string;
          last_at?: string;
          on_android?: boolean;
          on_web?: boolean;
          opens?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          address: string | null;
          centre_name: string;
          email: string | null;
          facebook_url: string | null;
          id: number;
          instagram_url: string | null;
          map_url: string | null;
          phone: string | null;
          play_store_url: string | null;
          timings: string | null;
          updated_at: string;
          whatsapp: string | null;
          youtube_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          centre_name?: string;
          email?: string | null;
          facebook_url?: string | null;
          id?: number;
          instagram_url?: string | null;
          map_url?: string | null;
          phone?: string | null;
          play_store_url?: string | null;
          timings?: string | null;
          updated_at?: string;
          whatsapp?: string | null;
          youtube_url?: string | null;
        };
        Update: {
          address?: string | null;
          centre_name?: string;
          email?: string | null;
          facebook_url?: string | null;
          id?: number;
          instagram_url?: string | null;
          map_url?: string | null;
          phone?: string | null;
          play_store_url?: string | null;
          timings?: string | null;
          updated_at?: string;
          whatsapp?: string | null;
          youtube_url?: string | null;
        };
        Relationships: [];
      };
      banners: {
        Row: {
          course_id: string | null;
          created_at: string;
          id: string;
          image_path: string;
          is_active: boolean;
          position: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          course_id?: string | null;
          created_at?: string;
          id?: string;
          image_path: string;
          is_active?: boolean;
          position?: number;
          updated_at?: string;
        };
        Update: {
          course_id?: string | null;
          created_at?: string;
          id?: string;
          image_path?: string;
          is_active?: boolean;
          position?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'banners_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
      centre_documents: {
        Row: {
          centre_id: string | null;
          created_at: string;
          drive_id: string;
          drive_kind: string;
          id: string;
          is_active: boolean;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          centre_id?: string | null;
          created_at?: string;
          drive_id: string;
          drive_kind: string;
          id?: string;
          is_active?: boolean;
          title: string;
          updated_at?: string;
        };
        Update: {
          centre_id?: string | null;
          created_at?: string;
          drive_id?: string;
          drive_kind?: string;
          id?: string;
          is_active?: boolean;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'centre_documents_centre_id_fkey';
            columns: ['centre_id'];
            isOneToOne: false;
            referencedRelation: 'centres';
            referencedColumns: ['id'];
          },
        ];
      };
      centre_message_reads: {
        Row: {
          message_id: string;
          read_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          message_id: string;
          read_at?: string;
          user_id: string;
        };
        Update: {
          message_id?: string;
          read_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'centre_message_reads_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'centre_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      centre_messages: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          id: string;
          push_failed: number;
          push_sent: number;
          pushed_at: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          push_failed?: number;
          push_sent?: number;
          pushed_at?: string | null;
          title: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          push_failed?: number;
          push_sent?: number;
          pushed_at?: string | null;
          title?: string;
        };
        Relationships: [];
      };
      centres: {
        Row: {
          address: string;
          created_at: string;
          id: string;
          map_url: string | null;
          name: string;
          position: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          created_at?: string;
          id?: string;
          map_url?: string | null;
          name: string;
          position?: number;
          updated_at?: string;
        };
        Update: {
          address?: string;
          created_at?: string;
          id?: string;
          map_url?: string | null;
          name?: string;
          position?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      comment_blocks: {
        Row: {
          blocked_user_id: string;
          created_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_user_id: string;
          created_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          blocked_user_id?: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      comment_reports: {
        Row: {
          comment_id: string;
          created_at: string;
          resolved_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id: string;
          created_at?: string;
          resolved_at?: string | null;
          user_id: string;
        };
        Update: {
          comment_id?: string;
          created_at?: string;
          resolved_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comment_reports_comment_id_fkey';
            columns: ['comment_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
        ];
      };
      comment_rules_accepted: {
        Row: {
          accepted_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string;
          user_id: string;
        };
        Update: {
          accepted_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      comments: {
        Row: {
          body: string;
          course_id: string | null;
          created_at: string;
          edited_at: string | null;
          id: string;
          is_hidden: boolean;
          is_pinned: boolean;
          is_private: boolean;
          lesson_id: string | null;
          parent_id: string | null;
          reviewed_at: string | null;
          test_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          course_id?: string | null;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          is_hidden?: boolean;
          is_pinned?: boolean;
          is_private?: boolean;
          lesson_id?: string | null;
          parent_id?: string | null;
          reviewed_at?: string | null;
          test_id?: string | null;
          user_id: string;
        };
        Update: {
          body?: string;
          course_id?: string | null;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          is_hidden?: boolean;
          is_pinned?: boolean;
          is_private?: boolean;
          lesson_id?: string | null;
          parent_id?: string | null;
          reviewed_at?: string | null;
          test_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comments_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'comments_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'test_usage';
            referencedColumns: ['test_id'];
          },
          {
            foreignKeyName: 'comments_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      course_items: {
        Row: {
          child_course_id: string | null;
          course_id: string;
          created_at: string;
          id: string;
          lesson_id: string | null;
          position: number;
          section_id: string | null;
          test_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          child_course_id?: string | null;
          course_id: string;
          created_at?: string;
          id?: string;
          lesson_id?: string | null;
          position: number;
          section_id?: string | null;
          test_id?: string | null;
        };
        Update: {
          child_course_id?: string | null;
          course_id?: string;
          created_at?: string;
          id?: string;
          lesson_id?: string | null;
          position?: number;
          section_id?: string | null;
          test_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'course_items_child_course_id_fkey';
            columns: ['child_course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'course_items_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'course_items_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'course_items_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'course_items_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'section_usage';
            referencedColumns: ['section_id'];
          },
          {
            foreignKeyName: 'course_items_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'sections';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'course_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'test_usage';
            referencedColumns: ['test_id'];
          },
          {
            foreignKeyName: 'course_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      course_sections: {
        Row: {
          course_id: string;
          position: number;
          section_id: string;
        };
        ComputedFields: never;
        Insert: {
          course_id: string;
          position: number;
          section_id: string;
        };
        Update: {
          course_id?: string;
          position?: number;
          section_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'course_sections_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'course_sections_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'section_usage';
            referencedColumns: ['section_id'];
          },
          {
            foreignKeyName: 'course_sections_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'sections';
            referencedColumns: ['id'];
          },
        ];
      };
      courses: {
        Row: {
          about_points: string[];
          color: string | null;
          coming_soon: boolean;
          created_at: string;
          duration_text: string;
          id: string;
          is_paid: boolean;
          is_published: boolean;
          original_price_paise: number | null;
          price_paise: number;
          short_description: string;
          sort_order: number;
          text_color: string | null;
          thumbnail_path: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          about_points?: string[];
          color?: string | null;
          coming_soon?: boolean;
          created_at?: string;
          duration_text?: string;
          id?: string;
          is_paid?: boolean;
          is_published?: boolean;
          original_price_paise?: number | null;
          price_paise?: number;
          short_description?: string;
          sort_order?: number;
          text_color?: string | null;
          thumbnail_path?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          about_points?: string[];
          color?: string | null;
          coming_soon?: boolean;
          created_at?: string;
          duration_text?: string;
          id?: string;
          is_paid?: boolean;
          is_published?: boolean;
          original_price_paise?: number | null;
          price_paise?: number;
          short_description?: string;
          sort_order?: number;
          text_color?: string | null;
          thumbnail_path?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      home_notices: {
        Row: {
          audience: string;
          body: string;
          course_id: string | null;
          created_at: string;
          ends_at: string | null;
          id: string;
          is_active: boolean;
          kind: string;
          link_kind: string;
          link_label: string | null;
          link_url: string | null;
          position: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          body?: string;
          course_id?: string | null;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          kind?: string;
          link_kind?: string;
          link_label?: string | null;
          link_url?: string | null;
          position?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          audience?: string;
          body?: string;
          course_id?: string | null;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          kind?: string;
          link_kind?: string;
          link_label?: string | null;
          link_url?: string | null;
          position?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'home_notices_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
      lesson_activity_days: {
        Row: {
          course_id: string | null;
          day: string;
          first_at: string;
          last_at: string;
          lesson_id: string;
          seconds_watched: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          course_id?: string | null;
          day: string;
          first_at?: string;
          last_at?: string;
          lesson_id: string;
          seconds_watched?: number;
          user_id: string;
        };
        Update: {
          course_id?: string | null;
          day?: string;
          first_at?: string;
          last_at?: string;
          lesson_id?: string;
          seconds_watched?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lesson_activity_days_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lesson_activity_days_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'lesson_activity_days_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
        ];
      };
      lesson_progress: {
        Row: {
          completed_at: string | null;
          course_id: string | null;
          duration_seconds: number | null;
          first_opened_at: string;
          last_opened_at: string;
          lesson_id: string;
          position_seconds: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          course_id?: string | null;
          duration_seconds?: number | null;
          first_opened_at?: string;
          last_opened_at?: string;
          lesson_id: string;
          position_seconds?: number;
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          course_id?: string | null;
          duration_seconds?: number | null;
          first_opened_at?: string;
          last_opened_at?: string;
          lesson_id?: string;
          position_seconds?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lesson_progress_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lesson_progress_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'lesson_progress_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
        ];
      };
      lesson_ratings: {
        Row: {
          created_at: string;
          lesson_id: string;
          stars: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          lesson_id: string;
          stars: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          lesson_id?: string;
          stars?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lesson_ratings_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'lesson_ratings_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
        ];
      };
      lessons: {
        Row: {
          created_at: string;
          duration_seconds: number | null;
          id: string;
          kind: Database['public']['Enums']['lesson_kind'];
          live_starts_at: string | null;
          live_status: string | null;
          notes_lesson_id: string | null;
          pdf_path: string | null;
          pdf_size_bytes: number | null;
          thumbnail_url: string | null;
          title: string;
          updated_at: string;
          youtube_video_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_seconds?: number | null;
          id?: string;
          kind: Database['public']['Enums']['lesson_kind'];
          live_starts_at?: string | null;
          live_status?: string | null;
          notes_lesson_id?: string | null;
          pdf_path?: string | null;
          pdf_size_bytes?: number | null;
          thumbnail_url?: string | null;
          title: string;
          updated_at?: string;
          youtube_video_id?: string | null;
        };
        Update: {
          created_at?: string;
          duration_seconds?: number | null;
          id?: string;
          kind?: Database['public']['Enums']['lesson_kind'];
          live_starts_at?: string | null;
          live_status?: string | null;
          notes_lesson_id?: string | null;
          pdf_path?: string | null;
          pdf_size_bytes?: number | null;
          thumbnail_url?: string | null;
          title?: string;
          updated_at?: string;
          youtube_video_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'lessons_notes_lesson_id_fkey';
            columns: ['notes_lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'lessons_notes_lesson_id_fkey';
            columns: ['notes_lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          comment_id: string;
          created_at: string;
          id: string;
          kind: string;
          read_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id: string;
          created_at?: string;
          id?: string;
          kind: string;
          read_at?: string | null;
          user_id: string;
        };
        Update: {
          comment_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          read_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_comment_id_fkey';
            columns: ['comment_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          city: string | null;
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          interested_course_id: string | null;
          phone: string | null;
          profile_completed_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          interested_course_id?: string | null;
          phone?: string | null;
          profile_completed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          city?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          interested_course_id?: string | null;
          phone?: string | null;
          profile_completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_interested_course_id_fkey';
            columns: ['interested_course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
      push_devices: {
        Row: {
          created_at: string;
          last_seen_at: string;
          platform: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          last_seen_at?: string;
          platform?: string;
          token: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          last_seen_at?: string;
          platform?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      section_items: {
        Row: {
          child_section_id: string | null;
          created_at: string;
          id: string;
          lesson_id: string | null;
          position: number;
          section_id: string;
          test_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          child_section_id?: string | null;
          created_at?: string;
          id?: string;
          lesson_id?: string | null;
          position: number;
          section_id: string;
          test_id?: string | null;
        };
        Update: {
          child_section_id?: string | null;
          created_at?: string;
          id?: string;
          lesson_id?: string | null;
          position?: number;
          section_id?: string;
          test_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'section_items_child_section_id_fkey';
            columns: ['child_section_id'];
            isOneToOne: false;
            referencedRelation: 'section_usage';
            referencedColumns: ['section_id'];
          },
          {
            foreignKeyName: 'section_items_child_section_id_fkey';
            columns: ['child_section_id'];
            isOneToOne: false;
            referencedRelation: 'sections';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'section_items_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'section_items_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'section_items_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'section_usage';
            referencedColumns: ['section_id'];
          },
          {
            foreignKeyName: 'section_items_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'sections';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'section_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'test_usage';
            referencedColumns: ['test_id'];
          },
          {
            foreignKeyName: 'section_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      section_lessons: {
        Row: {
          lesson_id: string;
          position: number;
          section_id: string;
        };
        ComputedFields: never;
        Insert: {
          lesson_id: string;
          position: number;
          section_id: string;
        };
        Update: {
          lesson_id?: string;
          position?: number;
          section_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'section_lessons_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson_usage';
            referencedColumns: ['lesson_id'];
          },
          {
            foreignKeyName: 'section_lessons_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lessons';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'section_lessons_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'section_usage';
            referencedColumns: ['section_id'];
          },
          {
            foreignKeyName: 'section_lessons_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'sections';
            referencedColumns: ['id'];
          },
        ];
      };
      sections: {
        Row: {
          color: string | null;
          created_at: string;
          description: string;
          id: string;
          level: Database['public']['Enums']['section_level'];
          text_color: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          level?: Database['public']['Enums']['section_level'];
          text_color?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          level?: Database['public']['Enums']['section_level'];
          text_color?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      staff: {
        Row: {
          added_by: string | null;
          created_at: string;
          role: Database['public']['Enums']['staff_role'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          created_at?: string;
          role: Database['public']['Enums']['staff_role'];
          user_id: string;
        };
        Update: {
          added_by?: string | null;
          created_at?: string;
          role?: Database['public']['Enums']['staff_role'];
          user_id?: string;
        };
        Relationships: [];
      };
      test_answer_keys: {
        Row: {
          correct_option: number;
          explanation: string;
          question_id: string;
        };
        ComputedFields: never;
        Insert: {
          correct_option: number;
          explanation?: string;
          question_id: string;
        };
        Update: {
          correct_option?: number;
          explanation?: string;
          question_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'test_answer_keys_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: true;
            referencedRelation: 'test_questions';
            referencedColumns: ['id'];
          },
        ];
      };
      test_answers: {
        Row: {
          answered_at: string;
          attempt_id: string;
          question_id: string;
          selected_option: number;
        };
        ComputedFields: never;
        Insert: {
          answered_at?: string;
          attempt_id: string;
          question_id: string;
          selected_option: number;
        };
        Update: {
          answered_at?: string;
          attempt_id?: string;
          question_id?: string;
          selected_option?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'test_answers_attempt_id_fkey';
            columns: ['attempt_id'];
            isOneToOne: false;
            referencedRelation: 'test_attempts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_answers_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'test_questions';
            referencedColumns: ['id'];
          },
        ];
      };
      test_attempts: {
        Row: {
          attempt_number: number;
          away_seconds: number;
          away_since: string | null;
          deadline_at: string;
          ended_for_leaving: boolean;
          id: string;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number | null;
          question_ids: string[];
          question_index: number;
          question_seconds: number | null;
          question_started_at: string | null;
          started_at: string;
          submitted_at: string | null;
          test_id: string;
          user_id: string;
          visit_id: string | null;
          visit_ids: string[];
        };
        ComputedFields: never;
        Insert: {
          attempt_number?: number;
          away_seconds?: number;
          away_since?: string | null;
          deadline_at: string;
          ended_for_leaving?: boolean;
          id?: string;
          is_late?: boolean;
          leave_count?: number;
          leaves_allowed?: number | null;
          question_ids?: string[];
          question_index?: number;
          question_seconds?: number | null;
          question_started_at?: string | null;
          started_at?: string;
          submitted_at?: string | null;
          test_id: string;
          user_id: string;
          visit_id?: string | null;
          visit_ids?: string[];
        };
        Update: {
          attempt_number?: number;
          away_seconds?: number;
          away_since?: string | null;
          deadline_at?: string;
          ended_for_leaving?: boolean;
          id?: string;
          is_late?: boolean;
          leave_count?: number;
          leaves_allowed?: number | null;
          question_ids?: string[];
          question_index?: number;
          question_seconds?: number | null;
          question_started_at?: string | null;
          started_at?: string;
          submitted_at?: string | null;
          test_id?: string;
          user_id?: string;
          visit_id?: string | null;
          visit_ids?: string[];
        };
        Relationships: [
          {
            foreignKeyName: 'test_attempts_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'test_usage';
            referencedColumns: ['test_id'];
          },
          {
            foreignKeyName: 'test_attempts_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      test_questions: {
        Row: {
          created_at: string;
          id: string;
          marks: number;
          options: string[];
          position: number;
          prompt: string;
          test_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          marks?: number;
          options: string[];
          position: number;
          prompt: string;
          test_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          marks?: number;
          options?: string[];
          position?: number;
          prompt?: string;
          test_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'test_questions_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'test_usage';
            referencedColumns: ['test_id'];
          },
          {
            foreignKeyName: 'test_questions_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      test_series: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          is_published: boolean;
          position: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          is_published?: boolean;
          position?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          is_published?: boolean;
          position?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      test_series_items: {
        Row: {
          created_at: string;
          position: number;
          series_id: string;
          test_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          position: number;
          series_id: string;
          test_id: string;
        };
        Update: {
          created_at?: string;
          position?: number;
          series_id?: string;
          test_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'test_series_items_series_id_fkey';
            columns: ['series_id'];
            isOneToOne: false;
            referencedRelation: 'test_series';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_series_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'test_usage';
            referencedColumns: ['test_id'];
          },
          {
            foreignKeyName: 'test_series_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      tests: {
        Row: {
          allow_late: boolean;
          allow_retake: boolean;
          course_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string;
          duration_minutes: number;
          ends_at: string;
          id: string;
          is_published: boolean;
          leaves_allowed: number | null;
          pass_percent: number | null;
          question_seconds: number | null;
          show_review: boolean;
          starts_at: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          allow_late?: boolean;
          allow_retake?: boolean;
          course_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          duration_minutes: number;
          ends_at: string;
          id?: string;
          is_published?: boolean;
          leaves_allowed?: number | null;
          pass_percent?: number | null;
          question_seconds?: number | null;
          show_review?: boolean;
          starts_at: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          allow_late?: boolean;
          allow_retake?: boolean;
          course_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          duration_minutes?: number;
          ends_at?: string;
          id?: string;
          is_published?: boolean;
          leaves_allowed?: number | null;
          pass_percent?: number | null;
          question_seconds?: number | null;
          show_review?: boolean;
          starts_at?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tests_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      lesson_usage: {
        Row: {
          attached_to_video_count: number | null;
          lesson_id: string | null;
          section_count: number | null;
        };
        ComputedFields: never;
        Insert: {
          attached_to_video_count?: never;
          lesson_id?: string | null;
          section_count?: never;
        };
        Update: {
          attached_to_video_count?: never;
          lesson_id?: string | null;
          section_count?: never;
        };
        Relationships: [];
      };
      section_usage: {
        Row: {
          course_count: number | null;
          section_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          course_count?: never;
          section_id?: string | null;
        };
        Update: {
          course_count?: never;
          section_id?: string | null;
        };
        Relationships: [];
      };
      staff_directory: {
        Row: {
          created_at: string | null;
          email: string | null;
          full_name: string | null;
          role: Database['public']['Enums']['staff_role'] | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      student_daily_activity: {
        Row: {
          app_opens: number | null;
          day: string | null;
          on_android: boolean | null;
          on_web: boolean | null;
          pdfs: number | null;
          seconds_watched: number | null;
          tests: number | null;
          user_id: string | null;
          videos: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      student_directory: {
        Row: {
          city: string | null;
          created_at: string | null;
          email: string | null;
          full_name: string | null;
          id: string | null;
          interested_course_id: string | null;
          interested_course_title: string | null;
          phone: string | null;
          profile_completed_at: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'profiles_interested_course_id_fkey';
            columns: ['interested_course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
      student_progress: {
        Row: {
          city: string | null;
          courses_opened: number | null;
          created_at: string | null;
          email: string | null;
          full_name: string | null;
          id: string | null;
          interested_course_title: string | null;
          last_active_at: string | null;
          pdfs_opened: number | null;
          phone: string | null;
          tests_taken: number | null;
          videos_started: number | null;
          videos_watched: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      test_usage: {
        Row: {
          attempt_count: number | null;
          question_count: number | null;
          test_id: string | null;
          total_marks: number | null;
        };
        ComputedFields: never;
        Insert: {
          attempt_count?: never;
          question_count?: never;
          test_id?: string | null;
          total_marks?: never;
        };
        Update: {
          attempt_count?: never;
          question_count?: never;
          test_id?: string | null;
          total_marks?: never;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_comment_rules: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      add_content: {
        Args: {
          p_item_ids: string[];
          p_item_type: string;
          p_parent_id: string;
          p_parent_type: string;
        };
        Returns: number;
      };
      add_staff_by_email: {
        Args: {
          p_email: string;
          p_role: Database['public']['Enums']['staff_role'];
        };
        Returns: {
          added_by: string | null;
          created_at: string;
          role: Database['public']['Enums']['staff_role'];
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'staff';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      add_tests_to_series: {
        Args: { p_series_id: string; p_test_ids: string[] };
        Returns: undefined;
      };
      admin_comment_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          reported: number;
          unanswered: number;
        }[];
      };
      admin_comment_threads: {
        Args: { p_filter?: string; p_limit?: number };
        Returns: {
          author_is_staff: boolean;
          author_name: string;
          body: string;
          created_at: string;
          id: string;
          is_hidden: boolean;
          is_pinned: boolean;
          is_private: boolean;
          last_activity_at: string;
          open_reports: number;
          reply_count: number;
          staff_replied: boolean;
          target_id: string;
          target_title: string;
          target_type: string;
          user_id: string;
        }[];
      };
      admin_dashboard_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          attempts_total: number;
          courses_published: number;
          courses_total: number;
          lessons_total: number;
          students_last_7_days: number;
          students_total: number;
          tests_published: number;
          tests_total: number;
        }[];
      };
      attach_lesson: {
        Args: { p_lesson_id: string; p_section_id: string };
        Returns: number;
      };
      attach_lessons: {
        Args: { p_lesson_ids: string[]; p_section_id: string };
        Returns: number;
      };
      attach_section: {
        Args: { p_course_id: string; p_section_id: string };
        Returns: number;
      };
      claim_live_check: { Args: Record<PropertyKey, never>; Returns: boolean };
      comment_feed: {
        Args: { p_limit?: number; p_target_id: string; p_target_type: string };
        Returns: {
          author_is_staff: boolean;
          author_name: string;
          body: string;
          comment_total: number;
          created_at: string;
          edited_at: string;
          id: string;
          is_hidden: boolean;
          is_mine: boolean;
          is_pinned: boolean;
          is_private: boolean;
          open_reports: number;
          parent_id: string;
          reported_by_me: boolean;
          thread_total: number;
          user_id: string;
        }[];
      };
      comment_thread: {
        Args: { p_comment_id: string };
        Returns: {
          author_is_staff: boolean;
          author_name: string;
          body: string;
          course_id: string;
          created_at: string;
          edited_at: string;
          id: string;
          is_hidden: boolean;
          is_mine: boolean;
          is_pinned: boolean;
          is_private: boolean;
          open_reports: number;
          parent_id: string;
          reported_by_me: boolean;
          target_id: string;
          target_title: string;
          target_type: string;
          user_id: string;
        }[];
      };
      course_tree: {
        Args: { p_course_id: string };
        Returns: {
          color: string;
          depth: number;
          description: string;
          duration_seconds: number;
          item_id: string;
          item_type: string;
          key: string;
          lesson_kind: Database['public']['Enums']['lesson_kind'];
          level: Database['public']['Enums']['section_level'];
          notes_id: string;
          notes_pdf_path: string;
          notes_size_bytes: number;
          notes_title: string;
          parent_key: string;
          pdf_path: string;
          pdf_size_bytes: number;
          position: number;
          test_duration_minutes: number;
          test_ends_at: string;
          test_starts_at: string;
          text_color: string;
          thumbnail_url: string;
          title: string;
          youtube_video_id: string;
        }[];
      };
      create_group: {
        Args: {
          p_description?: string;
          p_level: Database['public']['Enums']['section_level'];
          p_parent_id: string;
          p_parent_type: string;
          p_title: string;
        };
        Returns: string;
      };
      current_test_question: {
        Args: { p_attempt_id: string };
        Returns: {
          attempt_id: string;
          deadline_at: string;
          marks: number;
          options: string[];
          prompt: string;
          question_count: number;
          question_ends_at: string;
          question_id: string;
          question_index: number;
          question_started_at: string;
          selected_option: number;
          server_now: string;
          submitted_at: string;
        }[];
      };
      delete_comment: { Args: { p_comment_id: string }; Returns: undefined };
      delete_test_question: {
        Args: { p_question_id: string };
        Returns: undefined;
      };
      detach_lesson: {
        Args: { p_lesson_id: string; p_section_id: string };
        Returns: undefined;
      };
      detach_section: {
        Args: { p_course_id: string; p_section_id: string };
        Returns: undefined;
      };
      edit_comment: {
        Args: { p_body: string; p_comment_id: string };
        Returns: undefined;
      };
      enter_test_attempt: {
        Args: {
          p_attempt_id: string;
          p_away_seconds?: number;
          p_seconds_ago?: number;
          p_visit: string;
        };
        Returns: {
          attempt_number: number;
          away_seconds: number;
          away_since: string | null;
          deadline_at: string;
          ended_for_leaving: boolean;
          id: string;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number | null;
          question_ids: string[];
          question_index: number;
          question_seconds: number | null;
          question_started_at: string | null;
          started_at: string;
          submitted_at: string | null;
          test_id: string;
          user_id: string;
          visit_id: string | null;
          visit_ids: string[];
        };
        SetofOptions: {
          from: '*';
          to: 'test_attempts';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      hide_comment_author: {
        Args: { p_comment_id: string };
        Returns: undefined;
      };
      import_test_questions: {
        Args: { p_questions: Json; p_test_id: string };
        Returns: number;
      };
      leave_test_attempt: {
        Args: {
          p_answers?: Json;
          p_attempt_id: string;
          p_seconds_ago?: number;
          p_visit: string;
        };
        Returns: {
          attempt_number: number;
          away_seconds: number;
          away_since: string | null;
          deadline_at: string;
          ended_for_leaving: boolean;
          id: string;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number | null;
          question_ids: string[];
          question_index: number;
          question_seconds: number | null;
          question_started_at: string | null;
          started_at: string;
          submitted_at: string | null;
          test_id: string;
          user_id: string;
          visit_id: string | null;
          visit_ids: string[];
        };
        SetofOptions: {
          from: '*';
          to: 'test_attempts';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      lesson_rating: {
        Args: { p_lesson_id: string };
        Returns: {
          average: number;
          mine: number;
          ratings: number;
        }[];
      };
      lesson_rating_totals: {
        Args: Record<PropertyKey, never>;
        Returns: {
          average: number;
          lesson_id: string;
          ratings: number;
        }[];
      };
      live_lessons: {
        Args: Record<PropertyKey, never>;
        Returns: {
          course_id: string;
          course_title: string;
          lesson_id: string;
          live_starts_at: string;
          live_status: string;
          parent_key: string;
          thumbnail_url: string;
          title: string;
          youtube_video_id: string;
        }[];
      };
      mark_all_centre_messages_read: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      mark_centre_message_read: {
        Args: { p_message_id: string };
        Returns: undefined;
      };
      mark_notification_read: {
        Args: { p_notification_id: string };
        Returns: undefined;
      };
      mark_thread_notifications_read: {
        Args: { p_thread_id: string };
        Returns: undefined;
      };
      my_centre_messages: {
        Args: { p_limit?: number };
        Returns: {
          body: string;
          created_at: string;
          id: string;
          is_read: boolean;
          title: string;
        }[];
      };
      my_hidden_comment_authors: {
        Args: Record<PropertyKey, never>;
        Returns: {
          full_name: string;
          hidden_at: string;
          id: string;
        }[];
      };
      my_notifications: {
        Args: { p_limit?: number };
        Returns: {
          actor_is_staff: boolean;
          actor_name: string;
          comment_id: string;
          created_at: string;
          id: string;
          is_private: boolean;
          is_reply_to_me: boolean;
          kind: string;
          read_at: string;
          snippet: string;
          target_id: string;
          target_title: string;
          target_type: string;
          thread_id: string;
        }[];
      };
      my_tests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          allow_late: boolean;
          allow_retake: boolean;
          attempt_count: number;
          attempt_deadline_at: string;
          attempt_id: string;
          attempt_is_late: boolean;
          attempt_leaves_allowed: number;
          attempt_number: number;
          attempt_question_seconds: number;
          attempt_started_at: string;
          attempt_submitted_at: string;
          best_score: number;
          course_id: string;
          course_title: string;
          description: string;
          duration_minutes: number;
          ends_at: string;
          id: string;
          leaves_allowed: number;
          pass_percent: number;
          question_count: number;
          question_seconds: number;
          score: number;
          server_now: string;
          show_review: boolean;
          starts_at: string;
          title: string;
          total_marks: number;
        }[];
      };
      my_unread_centre_message_count: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      my_unread_notification_count: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      next_test_question: {
        Args: { p_answers?: Json; p_attempt_id: string; p_from_index: number };
        Returns: {
          attempt_id: string;
          deadline_at: string;
          marks: number;
          options: string[];
          prompt: string;
          question_count: number;
          question_ends_at: string;
          question_id: string;
          question_index: number;
          question_started_at: string;
          selected_option: number;
          server_now: string;
          submitted_at: string;
        }[];
      };
      post_comment: {
        Args: {
          p_body: string;
          p_course_id?: string;
          p_is_private?: boolean;
          p_target_id: string;
          p_target_type: string;
        };
        Returns: string;
      };
      public_course_outline: {
        Args: { p_course_id: string };
        Returns: {
          duration_seconds: number;
          lesson_kind: Database['public']['Enums']['lesson_kind'];
          lesson_position: number;
          lesson_title: string;
          unit_description: string;
          unit_position: number;
          unit_title: string;
        }[];
      };
      public_course_tree: {
        Args: { p_course_id: string };
        Returns: {
          color: string;
          depth: number;
          duration_seconds: number;
          has_notes: boolean;
          item_type: string;
          key: string;
          lesson_kind: Database['public']['Enums']['lesson_kind'];
          level: Database['public']['Enums']['section_level'];
          parent_key: string;
          position: number;
          test_duration_minutes: number;
          text_color: string;
          title: string;
        }[];
      };
      public_site_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          courses: number;
          notes: number;
          tests: number;
          videos: number;
        }[];
      };
      public_test_series: {
        Args: Record<PropertyKey, never>;
        Returns: {
          description: string;
          id: string;
          test_count: number;
          title: string;
        }[];
      };
      public_upcoming_tests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          course_title: string;
          duration_minutes: number;
          ends_at: string;
          id: string;
          question_count: number;
          server_now: string;
          starts_at: string;
          title: string;
        }[];
      };
      rate_lesson: {
        Args: { p_lesson_id: string; p_stars: number };
        Returns: {
          average: number;
          mine: number;
          ratings: number;
        }[];
      };
      record_app_open: { Args: { p_platform?: string }; Returns: undefined };
      record_lesson_progress: {
        Args: {
          p_course_id?: string;
          p_duration_seconds?: number;
          p_lesson_id: string;
          p_position_seconds?: number;
        };
        Returns: undefined;
      };
      register_push_device: { Args: { p_token: string }; Returns: undefined };
      remove_content: {
        Args: { p_entry_id: string; p_parent_id: string; p_parent_type: string };
        Returns: undefined;
      };
      remove_staff: { Args: { p_user_id: string }; Returns: undefined };
      remove_test_from_series: {
        Args: { p_series_id: string; p_test_id: string };
        Returns: undefined;
      };
      reorder_centres: { Args: { p_ids: string[] }; Returns: undefined };
      reorder_content: {
        Args: {
          p_entry_ids: string[];
          p_parent_id: string;
          p_parent_type: string;
        };
        Returns: undefined;
      };
      reorder_course_sections: {
        Args: { p_course_id: string; p_section_ids: string[] };
        Returns: undefined;
      };
      reorder_home_notices: { Args: { p_ids: string[] }; Returns: undefined };
      reorder_section_lessons: {
        Args: { p_lesson_ids: string[]; p_section_id: string };
        Returns: undefined;
      };
      reorder_series_tests: {
        Args: { p_series_id: string; p_test_ids: string[] };
        Returns: undefined;
      };
      reorder_test_questions: {
        Args: { p_question_ids: string[]; p_test_id: string };
        Returns: undefined;
      };
      reorder_test_series: {
        Args: { p_series_ids: string[] };
        Returns: undefined;
      };
      reply_to_comment: {
        Args: { p_body: string; p_comment_id: string };
        Returns: string;
      };
      report_comment: { Args: { p_comment_id: string }; Returns: undefined };
      retake_test: {
        Args: { p_can_time_questions?: boolean; p_test_id: string };
        Returns: {
          attempt_number: number;
          away_seconds: number;
          away_since: string | null;
          deadline_at: string;
          ended_for_leaving: boolean;
          id: string;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number | null;
          question_ids: string[];
          question_index: number;
          question_seconds: number | null;
          question_started_at: string | null;
          started_at: string;
          submitted_at: string | null;
          test_id: string;
          user_id: string;
          visit_id: string | null;
          visit_ids: string[];
        };
        SetofOptions: {
          from: '*';
          to: 'test_attempts';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      save_test_answers: {
        Args: { p_answers: Json; p_attempt_id: string };
        Returns: undefined;
      };
      save_test_question: {
        Args: {
          p_correct_option: number;
          p_explanation?: string;
          p_marks?: number;
          p_options: string[];
          p_prompt: string;
          p_question_id: string;
          p_test_id: string;
        };
        Returns: string;
      };
      series_leaderboard: {
        Args: { p_series_id: string };
        Returns: {
          full_name: string;
          is_final: boolean;
          is_me: boolean;
          place: number;
          ranked_count: number;
          score: number;
          test_count: number;
          tests_done: number;
          time_taken_seconds: number;
          total_marks: number;
        }[];
      };
      set_comment_hidden: {
        Args: { p_comment_id: string; p_hidden: boolean };
        Returns: undefined;
      };
      set_comment_pinned: {
        Args: { p_comment_id: string; p_pinned: boolean };
        Returns: undefined;
      };
      start_test: {
        Args: { p_can_time_questions?: boolean; p_test_id: string };
        Returns: {
          attempt_number: number;
          away_seconds: number;
          away_since: string | null;
          deadline_at: string;
          ended_for_leaving: boolean;
          id: string;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number | null;
          question_ids: string[];
          question_index: number;
          question_seconds: number | null;
          question_started_at: string | null;
          started_at: string;
          submitted_at: string | null;
          test_id: string;
          user_id: string;
          visit_id: string | null;
          visit_ids: string[];
        };
        SetofOptions: {
          from: '*';
          to: 'test_attempts';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      student_course_progress: {
        Args: { p_user_id: string };
        Returns: {
          course_id: string;
          last_opened_at: string;
          pdfs: number;
          pdfs_opened: number;
          title: string;
          videos: number;
          videos_progress: number;
          videos_watched: number;
        }[];
      };
      submit_test: {
        Args: { p_answers?: Json; p_attempt_id: string };
        Returns: {
          attempt_number: number;
          away_seconds: number;
          away_since: string | null;
          deadline_at: string;
          ended_for_leaving: boolean;
          id: string;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number | null;
          question_ids: string[];
          question_index: number;
          question_seconds: number | null;
          question_started_at: string | null;
          started_at: string;
          submitted_at: string | null;
          test_id: string;
          user_id: string;
          visit_id: string | null;
          visit_ids: string[];
        };
        SetofOptions: {
          from: '*';
          to: 'test_attempts';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      test_attempt_review: {
        Args: { p_attempt_id: string };
        Returns: {
          correct_option: number;
          explanation: string;
          marks: number;
          options: string[];
          prompt: string;
          question_id: string;
          question_position: number;
          selected_option: number;
        }[];
      };
      test_attempt_summary: {
        Args: { p_attempt_id: string };
        Returns: {
          answered_count: number;
          attempt_count: number;
          attempt_id: string;
          attempt_number: number;
          away_seconds: number;
          best_score: number;
          correct_count: number;
          deadline_at: string;
          ended_for_leaving: boolean;
          is_finished: boolean;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number;
          question_count: number;
          rank: number;
          rank_out_of: number;
          review_available: boolean;
          score: number;
          server_now: string;
          started_at: string;
          submitted_at: string;
          test_id: string;
          time_taken_seconds: number;
          total_marks: number;
          user_id: string;
          watched: boolean;
        }[];
      };
      test_leaderboard: {
        Args: { p_test_id: string };
        Returns: {
          full_name: string;
          is_final: boolean;
          is_me: boolean;
          place: number;
          ranked_count: number;
          score: number;
          time_taken_seconds: number;
          total_marks: number;
        }[];
      };
      test_results: {
        Args: { p_test_id: string };
        Returns: {
          answered_count: number;
          attempt_count: number;
          attempt_id: string;
          attempts_with_leaves: number;
          away_seconds: number;
          correct_count: number;
          deadline_at: string;
          email: string;
          ended_for_leaving: boolean;
          full_name: string;
          is_finished: boolean;
          is_late: boolean;
          leave_count: number;
          leaves_allowed: number;
          phone: string;
          score: number;
          started_at: string;
          submitted_at: string;
          time_taken_seconds: number;
          user_id: string;
          watched: boolean;
        }[];
      };
      unhide_comment_author: {
        Args: { p_block_id: string };
        Returns: undefined;
      };
      unregister_push_device: { Args: { p_token: string }; Returns: undefined };
      use_ai_image_allowance: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
    };
    Enums: {
      lesson_kind: 'video' | 'pdf';
      section_level: 'unit' | 'lesson' | 'chapter';
      staff_role: 'owner' | 'admin';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      lesson_kind: ['video', 'pdf'],
      section_level: ['unit', 'lesson', 'chapter'],
      staff_role: ['owner', 'admin'],
    },
  },
} as const;
