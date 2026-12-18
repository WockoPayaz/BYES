export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      applications: {
        Row: {
          attempt_number: number
          created_at: string
          event_id: string
          id: string
          leader_id: string
          pricing_category: string | null
          registration_id: string | null
          reserved: number
          state: Database["public"]["Enums"]["application_state"]
          submitted_at: string | null
          team_count: number | null
          total_pkr: number | null
          unit_pkr: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_number?: number
          created_at?: string
          event_id: string
          id?: string
          leader_id: string
          pricing_category?: string | null
          registration_id?: string | null
          reserved?: number
          state?: Database["public"]["Enums"]["application_state"]
          submitted_at?: string | null
          team_count?: number | null
          total_pkr?: never
          unit_pkr?: number | null
          updated_at?: string
        }
        Update: {
          attempt_number?: number
          created_at?: string
          event_id?: string
          id?: string
          leader_id?: string
          pricing_category?: string | null
          registration_id?: string | null
          reserved?: number
          state?: Database["public"]["Enums"]["application_state"]
          submitted_at?: string | null
          team_count?: number | null
          total_pkr?: never
          unit_pkr?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number
          closes_at: string
          contact: string | null
          created_at: string
          early_pkr: number
          early_until: string
          edition: number
          id: string
          max_age: number
          max_team: number
          min_team: number
          name: string
          opens_at: string | null
          registration_enabled: boolean
          regular_pkr: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          closes_at: string
          contact?: string | null
          created_at?: string
          early_pkr: number
          early_until: string
          edition: number
          id?: string
          max_age: number
          max_team: number
          min_team: number
          name: string
          opens_at?: string | null
          registration_enabled?: boolean
          regular_pkr: number
          timezone: string
          updated_at?: string
        }
        Update: {
          capacity?: number
          closes_at?: string
          contact?: string | null
          created_at?: string
          early_pkr?: number
          early_until?: string
          edition?: number
          id?: string
          max_age?: number
          max_team?: number
          min_team?: number
          name?: string
          opens_at?: string | null
          registration_enabled?: boolean
          regular_pkr?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      itinerary_sessions: {
        Row: {
          id: string
          kind: string
          published: boolean
          revision: number
          session_date: string
          start_time: string
          title: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind: string
          published?: boolean
          revision?: number
          session_date: string
          start_time: string
          title: string
        }
        Update: {
          id?: string
          kind?: string
          published?: boolean
          revision?: number
          session_date?: string
          start_time?: string
          title?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          announcement: string | null
          application_id: string | null
          created_at: string
          id: string
          message_code: string
          participant_name: string | null
          read_at: string | null
          reason: string | null
          recipient: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          announcement?: string | null
          application_id?: string | null
          created_at?: string
          id?: string
          message_code: string
          participant_name?: string | null
          read_at?: string | null
          reason?: string | null
          recipient: string
          title?: string | null
        }
        Update: {
          announcement?: string | null
          application_id?: string | null
          created_at?: string
          id?: string
          message_code?: string
          participant_name?: string | null
          read_at?: string | null
          reason?: string | null
          recipient?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_fkey"
            columns: ["recipient"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      participants: {
        Row: {
          application_id: string
          birth_date: string | null
          contact: string | null
          created_at: string
          enrollment: string | null
          full_name: string | null
          grade: string | null
          id: string
          institution: string | null
          is_leader: boolean
          position: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          birth_date?: string | null
          contact?: string | null
          created_at?: string
          enrollment?: string | null
          full_name?: string | null
          grade?: string | null
          id?: string
          institution?: string | null
          is_leader?: boolean
          position?: number | null
          updated_at?: string
        }
        Update: {
          application_id?: string
          birth_date?: string | null
          contact?: string | null
          created_at?: string
          enrollment?: string | null
          full_name?: string | null
          grade?: string | null
          id?: string
          institution?: string | null
          is_leader?: boolean
          position?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "participants_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      status_history: {
        Row: {
          application_id: string
          created_at: string
          current_state: Database["public"]["Enums"]["application_state"]
          id: string
          previous: Database["public"]["Enums"]["application_state"] | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          current_state: Database["public"]["Enums"]["application_state"]
          id?: string
          previous?: Database["public"]["Enums"]["application_state"] | null
        }
        Update: {
          application_id?: string
          created_at?: string
          current_state?: Database["public"]["Enums"]["application_state"]
          id?: string
          previous?: Database["public"]["Enums"]["application_state"] | null
        }
        Relationships: [
          {
            foreignKeyName: "status_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      study_resources: {
        Row: {
          category: string
          competition: string | null
          description: string
          id: string
          pdf_path: string | null
          published: boolean
          revision: number
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          competition?: string | null
          description?: string
          id?: string
          pdf_path?: string | null
          published?: boolean
          revision?: number
          title: string
          url?: string | null
        }
        Update: {
          category?: string
          competition?: string | null
          description?: string
          id?: string
          pdf_path?: string | null
          published?: boolean
          revision?: number
          title?: string
          url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      edit_roster: { Args: { params: Json }; Returns: undefined }
      admin_decide: {
        Args: { operation: string; params: Json }
        Returns: undefined
      }
      admin_read: { Args: { operation: string; params?: Json }; Returns: Json }
      admin_registration: {
        Args: {
          confirmed: boolean
          enabled: boolean
          reason: string
          version: string
        }
        Returns: undefined
      }
      admin_role: {
        Args: {
          assignment: Database["public"]["Enums"]["staff_role"]
          confirmed: boolean
          enabled: boolean
          expected: Database["public"]["Enums"]["staff_role"][]
          reason: string
          target: string
        }
        Returns: undefined
      }
      admin_test_purge: {
        Args: { operation: string; params?: Json }
        Returns: Json
      }
      event_day: { Args: { operation: string; term?: string }; Returns: Json }
      register_observer: {
        Args: { full_name: string; email: string; phone: string; document_type: string; photo: string; birth_date: string; institution?: string | null; completion_token?: string | null }
        Returns: string
      }
      observer_identity: { Args: { observer_id: string }; Returns: Json }
      observer_admin: { Args: { operation: string; params: Json }; Returns: Json }
      observer_admission: { Args: { lookup: string; member_id?: string; operation: string }; Returns: Json }
      admission: {
        Args: { lookup: string; member_id?: string; operation: string }
        Returns: Json
      }
      communications: {
        Args: { args?: Json; operation: string }
        Returns: Json
      }
      edition_controls: { Args: { payload: Json }; Returns: Json }
      finance_action: {
        Args: { operation: string; params?: Json }
        Returns: Json
      }
      finance_report: { Args: { params?: Json }; Returns: Json }
      has_staff_assignment: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      mail_job: { Args: { args?: Json; operation: string }; Returns: Json }
      my_staff_roles: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["staff_role"][]
      }
      portal_action: { Args: { args?: Json; operation: string }; Returns: Json }
      proof_operation: {
        Args: {
          doc_kind?: string
          expected?: number
          object_key?: string
          operation: string
          owner_id?: string
          person?: string
        }
        Returns: Json
      }
      receipt_cleanup: { Args: { removed?: string }; Returns: Json }
      registration: {
        Args: { action: string; expected?: number; payload?: Json }
        Returns: Json
      }
      registration_info: { Args: Record<PropertyKey, never>; Returns: Json }
      review_proof: {
        Args: { person: string; verified_aal: string; verified_actor: string }
        Returns: string
      }
      team_contact: {
        Args: { operation: string; params?: Json }
        Returns: Json
      }
      team_payment_instructions: { Args: { team: string }; Returns: string }
    }
    Enums: {
      application_state:
        | "draft"
        | "submitted"
        | "under_review"
        | "changes_required"
        | "rejected"
        | "awaiting_payment"
        | "payment_submitted"
        | "payment_changes_required"
        | "confirmed"
        | "cancelled"
        | "waitlisted"
      staff_role:
        | "super_admin"
        | "registration_officer"
        | "finance_officer"
        | "academics_manager"
        | "content_manager"
        | "event_staff"
        | "check_in_officer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      application_state: [
        "draft",
        "submitted",
        "under_review",
        "changes_required",
        "rejected",
        "awaiting_payment",
        "payment_submitted",
        "payment_changes_required",
        "confirmed",
        "cancelled",
        "waitlisted",
      ],
      staff_role: [
        "super_admin",
        "registration_officer",
        "finance_officer",
        "academics_manager",
        "content_manager",
        "event_staff",
        "check_in_officer",
      ],
    },
  },
} as const
