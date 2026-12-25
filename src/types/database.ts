
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "currencies": {
                  Row: {
                    "code": string,"minor_units": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"minor_units": number,"name": string
                  }
                  Update: {
                    "code"?: string,"minor_units"?: number,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"expense_audit_log": {
                  Row: {
                    "action": string,"changed_by": string | null,"created_at": string,"expense_id": string,"id": number,"new_values": Json | null,"old_values": Json | null,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"changed_by"?: string | null,"created_at"?: string,"expense_id": string,"id"?: never,"new_values"?: Json | null,"old_values"?: Json | null,"trip_id": string
                  }
                  Update: {
                    "action"?: string,"changed_by"?: string | null,"created_at"?: string,"expense_id"?: string,"id"?: never,"new_values"?: Json | null,"old_values"?: Json | null,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_audit_log_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expense_audit_log_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_splits": {
                  Row: {
                    "base_share_minor": number,"expense_id": string,"share_minor": number,"trip_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_share_minor": number,"expense_id": string,"share_minor": number,"trip_id": string,"user_id": string
                  }
                  Update: {
                    "base_share_minor"?: number,"expense_id"?: string,"share_minor"?: number,"trip_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_splits_expense_fk"
      columns: ["expense_id","trip_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id","trip_id"]
    },{
      foreignKeyName: "expense_splits_user_is_member"
      columns: ["trip_id","user_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["trip_id","user_id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount_minor": number,"base_amount_minor": number,"base_currency": string,"category": string | null,"comment": string | null,"created_at": string,"created_by": string,"currency": string,"deleted_at": string | null,"deleted_by": string | null,"exchange_rate": number,"expense_date": string,"id": string,"paid_by": string,"rate_date": string | null,"rate_source": string,"split_method": string,"trip_id": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"base_amount_minor": number,"base_currency": string,"category"?: string | null,"comment"?: string | null,"created_at"?: string,"created_by": string,"currency": string,"deleted_at"?: string | null,"deleted_by"?: string | null,"exchange_rate": number,"expense_date": string,"id"?: string,"paid_by": string,"rate_date"?: string | null,"rate_source": string,"split_method": string,"trip_id": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "amount_minor"?: number,"base_amount_minor"?: number,"base_currency"?: string,"category"?: string | null,"comment"?: string | null,"created_at"?: string,"created_by"?: string,"currency"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"exchange_rate"?: number,"expense_date"?: string,"id"?: string,"paid_by"?: string,"rate_date"?: string | null,"rate_source"?: string,"split_method"?: string,"trip_id"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_base_currency_fkey"
      columns: ["base_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "expenses_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_payer_is_member"
      columns: ["trip_id","paid_by"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["trip_id","user_id"]
    },{
      foreignKeyName: "expenses_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"ideas": {
                  Row: {
                    "created_at": string,"created_by": string,"deleted_at": string | null,"done_at": string | null,"id": string,"note": string | null,"title": string,"trip_id": string,"updated_at": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"deleted_at"?: string | null,"done_at"?: string | null,"id"?: string,"note"?: string | null,"title": string,"trip_id": string,"updated_at"?: string,"url"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"done_at"?: string | null,"id"?: string,"note"?: string | null,"title"?: string,"trip_id"?: string,"updated_at"?: string,"url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ideas_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"display_name": string,"email": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name": string,"email": string,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string,"email"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"trip_invitations": {
                  Row: {
                    "created_at": string,"created_by": string,"expires_at": string,"id": string,"invited_email": string | null,"kind": string,"revoked_at": string | null,"token_hash": string,"trip_id": string,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"expires_at": string,"id"?: string,"invited_email"?: string | null,"kind": string,"revoked_at"?: string | null,"token_hash": string,"trip_id": string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"expires_at"?: string,"id"?: string,"invited_email"?: string | null,"kind"?: string,"revoked_at"?: string | null,"token_hash"?: string,"trip_id"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trip_invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_invitations_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_invitations_used_by_fkey"
      columns: ["used_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"trip_members": {
                  Row: {
                    "id": string,"joined_at": string,"role": string,"trip_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"joined_at"?: string,"role"?: string,"trip_id": string,"user_id": string
                  }
                  Update: {
                    "id"?: string,"joined_at"?: string,"role"?: string,"trip_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trip_members_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"trips": {
                  Row: {
                    "base_currency": string,"created_at": string,"created_by": string,"destination": string | null,"end_date": string,"id": string,"name": string,"start_date": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_currency": string,"created_at"?: string,"created_by"?: string,"destination"?: string | null,"end_date": string,"id"?: string,"name": string,"start_date": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "base_currency"?: string,"created_at"?: string,"created_by"?: string,"destination"?: string | null,"end_date"?: string,"id"?: string,"name"?: string,"start_date"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trips_base_currency_fkey"
      columns: ["base_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "trips_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_email_invitation":
{ Args: { "p_invitation_id": string }; Returns: string
                           },
"accept_invitation":
{ Args: { "p_secret": string }; Returns: {
              "status": string,"trip_id": string
            }[]
                           },
"create_expense":
{ Args: { "p_amount_minor": number,"p_category": string,"p_comment": string,"p_currency": string,"p_exchange_rate": number,"p_expense_date": string,"p_paid_by": string,"p_participants": (string)[],"p_rate_date": string,"p_rate_source": string,"p_shares": (number)[],"p_split_method": string,"p_trip_id": string }; Returns: string
                           },
"create_idea":
{ Args: { "p_note"?: string,"p_title": string,"p_trip_id": string,"p_url"?: string }; Returns: string
                           },
"create_invitation":
{ Args: { "p_email"?: string,"p_kind": string,"p_trip_id": string }; Returns: {
              "expires_at": string,"invitation_id": string,"secret": string
            }[]
                           },
"delete_expense":
{ Args: { "p_expected_version": number,"p_expense_id": string }; Returns: undefined
                           },
"delete_idea":
{ Args: { "p_idea_id": string }; Returns: undefined
                           },
"get_invitation_preview":
{ Args: { "p_secret": string }; Returns: {
              "destination": string,"end_date": string,"inviter_name": string,"member_count": number,"start_date": string,"status": string,"trip_id": string,"trip_name": string
            }[]
                           },
"get_my_trip_summaries":
{ Args: Record<PropertyKey, never>; Returns: {
              "expense_count": number,"my_net_minor": number,"total_minor": number,"trip_id": string
            }[]
                           },
"get_trip_balances":
{ Args: { "p_trip_id": string }; Returns: {
              "net_minor": number,"owed_minor": number,"paid_minor": number,"user_id": string
            }[]
                           },
"leave_trip":
{ Args: { "p_trip_id": string }; Returns: undefined
                           },
"list_my_invitations":
{ Args: Record<PropertyKey, never>; Returns: {
              "destination": string,"end_date": string,"expires_at": string,"invitation_id": string,"inviter_name": string,"start_date": string,"trip_id": string,"trip_name": string
            }[]
                           },
"remove_trip_member":
{ Args: { "p_trip_id": string,"p_user_id": string }; Returns: undefined
                           },
"revoke_invitation":
{ Args: { "p_invitation_id": string }; Returns: undefined
                           },
"set_idea_done":
{ Args: { "p_done": boolean,"p_idea_id": string }; Returns: undefined
                           },
"update_expense":
{ Args: { "p_amount_minor": number,"p_category": string,"p_comment": string,"p_currency": string,"p_exchange_rate": number,"p_expected_version": number,"p_expense_date": string,"p_expense_id": string,"p_paid_by": string,"p_participants": (string)[],"p_rate_date": string,"p_rate_source": string,"p_shares": (number)[],"p_split_method": string }; Returns: undefined
                           },
"update_idea":
{ Args: { "p_idea_id": string,"p_note"?: string,"p_title": string,"p_url"?: string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
