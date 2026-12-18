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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      farms: {
        Row: {
          created_at: string
          district: string
          id: string
          latitude: number | null
          longitude: number | null
          name: string | null
          state: string
          updated_at: string
          user_id: string
          village: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          district: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string | null
          state: string
          updated_at?: string
          user_id?: string
          village?: string | null
        }
        Update: {
          created_at?: string
          district?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string | null
          state?: string
          updated_at?: string
          user_id?: string
          village?: string | null
        }
        Relationships: []
      }
      mandi_records: {
        Row: {
          arrival_date: string
          commodity: string
          district: string
          fetched_at: string
          grade: string
          market: string
          max_price: number | null
          min_price: number | null
          modal_price: number
          state: string
          variety: string
        }
        ComputedFields: never
        Insert: {
          arrival_date: string
          commodity: string
          district: string
          fetched_at?: string
          grade?: string
          market: string
          max_price?: number | null
          min_price?: number | null
          modal_price: number
          state: string
          variety?: string
        }
        Update: {
          arrival_date?: string
          commodity?: string
          district?: string
          fetched_at?: string
          grade?: string
          market?: string
          max_price?: number | null
          min_price?: number | null
          modal_price?: number
          state?: string
          variety?: string
        }
        Relationships: []
      }
      market_live_cache: {
        Row: {
          fetched_at: string
          prices: NonNullable<Json>
          state: string
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          prices?: NonNullable<Json>
          state: string
        }
        Update: {
          fetched_at?: string
          prices?: NonNullable<Json>
          state?: string
        }
        Relationships: []
      }
      market_price_history: {
        Row: {
          crop: string
          day: string
          markets: number
          max_price: number | null
          min_price: number | null
          price: number
          recorded_at: string
          state: string
        }
        ComputedFields: never
        Insert: {
          crop: string
          day: string
          markets?: number
          max_price?: number | null
          min_price?: number | null
          price: number
          recorded_at?: string
          state: string
        }
        Update: {
          crop?: string
          day?: string
          markets?: number
          max_price?: number | null
          min_price?: number | null
          price?: number
          recorded_at?: string
          state?: string
        }
        Relationships: []
      }
      market_prices: {
        Row: {
          crop: string
          demand_level: string
          id: string
          month: string
          price_per_quintal: number
          source: string
        }
        ComputedFields: never
        Insert: {
          crop: string
          demand_level: string
          id?: string
          month: string
          price_per_quintal: number
          source?: string
        }
        Update: {
          crop?: string
          demand_level?: string
          id?: string
          month?: string
          price_per_quintal?: number
          source?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      recommendations: {
        Row: {
          created_at: string
          id: string
          location_label: string
          result: NonNullable<Json>
          top_crop: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location_label: string
          result: NonNullable<Json>
          top_crop: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          location_label?: string
          result?: NonNullable<Json>
          top_crop?: string
          user_id?: string
        }
        Relationships: []
      }
      soil_records: {
        Row: {
          created_at: string
          id: string
          moisture: number | null
          nitrogen: number
          ph: number
          phosphorus: number
          potassium: number
          soil_temperature: number | null
          soil_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          moisture?: number | null
          nitrogen: number
          ph: number
          phosphorus: number
          potassium: number
          soil_temperature?: number | null
          soil_type?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          moisture?: number | null
          nitrogen?: number
          ph?: number
          phosphorus?: number
          potassium?: number
          soil_temperature?: number | null
          soil_type?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      mandi_facets: {
        Args: {
          p_day: string
          p_district: string
          p_q: string
          p_state: string
        }
        Returns: Json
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
    Enums: {},
  },
} as const
