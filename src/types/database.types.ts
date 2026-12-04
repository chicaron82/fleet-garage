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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      airport_flips: {
        Row: {
          flips: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          flips: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          flips?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      audits: {
        Row: {
          auditor_id: string
          auditor_name: string
          branch_id: string
          created_at: string
          crew: NonNullable<Json>
          date: string
          id: string
          owning_area: string
          plate: string
          sections: NonNullable<Json>
          status: string
          vehicle_number: string
        }
        ComputedFields: never
        Insert: {
          auditor_id: string
          auditor_name: string
          branch_id: string
          created_at?: string
          crew: NonNullable<Json>
          date: string
          id?: string
          owning_area: string
          plate: string
          sections: NonNullable<Json>
          status: string
          vehicle_number: string
        }
        Update: {
          auditor_id?: string
          auditor_name?: string
          branch_id?: string
          created_at?: string
          crew?: NonNullable<Json>
          date?: string
          id?: string
          owning_area?: string
          plate?: string
          sections?: NonNullable<Json>
          status?: string
          vehicle_number?: string
        }
        Relationships: []
      }
      branch_settings: {
        Row: {
          id: number
          peak_season: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          peak_season?: boolean
          updated_at?: string
        }
        Update: {
          id?: number
          peak_season?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      class_code_rental_class: {
        Row: {
          code: string
          learned_by: string | null
          pinned_at: string | null
          pinned_by: string | null
          rental_class: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          learned_by?: string | null
          pinned_at?: string | null
          pinned_by?: string | null
          rental_class: string
          updated_at?: string
        }
        Update: {
          code?: string
          learned_by?: string | null
          pinned_at?: string | null
          pinned_by?: string | null
          rental_class?: string
          updated_at?: string
        }
        Relationships: []
      }
      closing_inventories: {
        Row: {
          sheet: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          sheet: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          sheet?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      closing_inventory_entries: {
        Row: {
          day: string
          id: string
          lot_row: string
          note: string
          owning_area: string | null
          plate: string
          recorded_at: string
          rental_class: string | null
          sent_up_at: string | null
          sent_up_by: string | null
          seq: number
          status: string
          unit_number: string | null
          user_id: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          day: string
          id: string
          lot_row?: string
          note?: string
          owning_area?: string | null
          plate: string
          recorded_at?: string
          rental_class?: string | null
          sent_up_at?: string | null
          sent_up_by?: string | null
          seq?: number
          status: string
          unit_number?: string | null
          user_id: string
          vehicle_id?: string | null
        }
        Update: {
          day?: string
          id?: string
          lot_row?: string
          note?: string
          owning_area?: string | null
          plate?: string
          recorded_at?: string
          rental_class?: string | null
          sent_up_at?: string | null
          sent_up_by?: string | null
          seq?: number
          status?: string
          unit_number?: string | null
          user_id?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "closing_inventory_entries_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      effie_ledger: {
        Row: {
          amount_usd: number
          at: string
          cache_read_tokens: number | null
          cache_write_tokens: number | null
          id: number
          input_tokens: number | null
          kind: string
          model: string | null
          output_tokens: number | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          at?: string
          cache_read_tokens?: number | null
          cache_write_tokens?: number | null
          id?: number
          input_tokens?: number | null
          kind: string
          model?: string | null
          output_tokens?: number | null
          source?: string | null
        }
        Update: {
          amount_usd?: number
          at?: string
          cache_read_tokens?: number | null
          cache_write_tokens?: number | null
          id?: number
          input_tokens?: number | null
          kind?: string
          model?: string | null
          output_tokens?: number | null
          source?: string | null
        }
        Relationships: []
      }
      effie_memory: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "effie_memory_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      effie_pending_writes: {
        Row: {
          created_at: string
          id: string
          kind: string
          photos: Json | null
          proposal: NonNullable<Json>
          proposed_by: string
          reject_reason: string | null
          resolved_at: string | null
          resolved_by: string | null
          source: string
          status: string
          would_auto_clear: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          photos?: Json | null
          proposal: NonNullable<Json>
          proposed_by: string
          reject_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
          status?: string
          would_auto_clear?: boolean | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          photos?: Json | null
          proposal?: NonNullable<Json>
          proposed_by?: string
          reject_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
          status?: string
          would_auto_clear?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "effie_pending_writes_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "effie_pending_writes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      effie_threads: {
        Row: {
          thread: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          thread: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          thread?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ev_asset_loans: {
        Row: {
          asset_type: string
          borrower_unit: string
          created_at: string
          created_by: string | null
          id: string
          lender_vehicle_id: string
          notes: string | null
          returned_at: string | null
          returned_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          borrower_unit: string
          created_at?: string
          created_by?: string | null
          id?: string
          lender_vehicle_id: string
          notes?: string | null
          returned_at?: string | null
          returned_by?: string | null
          status?: string
        }
        Update: {
          asset_type?: string
          borrower_unit?: string
          created_at?: string
          created_by?: string | null
          id?: string
          lender_vehicle_id?: string
          notes?: string | null
          returned_at?: string | null
          returned_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ev_asset_loans_lender_vehicle_id_fkey"
            columns: ["lender_vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      ev_asset_updates: {
        Row: {
          adapter_status: string | null
          cable_status: string | null
          created_at: string
          id: string
          notes: string | null
          source: string
          updated_by: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          adapter_status?: string | null
          cable_status?: string | null
          created_at?: string
          id: string
          notes?: string | null
          source: string
          updated_by: string
          vehicle_id: string
        }
        Update: {
          adapter_status?: string | null
          cable_status?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          source?: string
          updated_by?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ev_asset_updates_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      facility_issues: {
        Row: {
          branch_id: string
          cleared_at: string | null
          cleared_by: string | null
          description: string | null
          id: string
          notes: string | null
          photo_url: string | null
          reopen_count: number
          reported_at: string
          reported_by: string
          severity: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          cleared_at?: string | null
          cleared_by?: string | null
          description?: string | null
          id?: string
          notes?: string | null
          photo_url?: string | null
          reopen_count?: number
          reported_at?: string
          reported_by: string
          severity?: string
          status?: string
          title: string
        }
        Update: {
          branch_id?: string
          cleared_at?: string | null
          cleared_by?: string | null
          description?: string | null
          id?: string
          notes?: string | null
          photo_url?: string | null
          reopen_count?: number
          reported_at?: string
          reported_by?: string
          severity?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      fleet_audit_dismissals: {
        Row: {
          branch_id: string | null
          dismissed_at: string
          dismissed_by: string | null
          finding_key: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          dismissed_at?: string
          dismissed_by?: string | null
          finding_key: string
          note?: string | null
        }
        Update: {
          branch_id?: string | null
          dismissed_at?: string
          dismissed_by?: string | null
          finding_key?: string
          note?: string | null
        }
        Relationships: []
      }
      fleet_balance: {
        Row: {
          date: string
          entered_at: string | null
          entered_by: string
          id: string
          in_count: number
          out_count: number
          projected_basis: string | null
          projected_in: number | null
          projected_out: number | null
        }
        ComputedFields: never
        Insert: {
          date: string
          entered_at?: string | null
          entered_by: string
          id?: string
          in_count: number
          out_count: number
          projected_basis?: string | null
          projected_in?: number | null
          projected_out?: number | null
        }
        Update: {
          date?: string
          entered_at?: string | null
          entered_by?: string
          id?: string
          in_count?: number
          out_count?: number
          projected_basis?: string | null
          projected_in?: number | null
          projected_out?: number | null
        }
        Relationships: []
      }
      fleet_daily_snapshot: {
        Row: {
          branch_id: string
          captured_at: string
          id: number
          missing_keycount: number
          missing_keytag: number
          needs_backfill: number
          snapshot_date: string
          total: number
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          captured_at?: string
          id?: number
          missing_keycount: number
          missing_keytag: number
          needs_backfill: number
          snapshot_date: string
          total: number
        }
        Update: {
          branch_id?: string
          captured_at?: string
          id?: number
          missing_keycount?: number
          missing_keytag?: number
          needs_backfill?: number
          snapshot_date?: string
          total?: number
        }
        Relationships: []
      }
      fuel_pump_readings: {
        Row: {
          branch_id: string
          created_at: string
          date: string
          digital_close: number | null
          digital_open: number | null
          id: string
          logged_by_id: string | null
          logged_by_name: string | null
          pump1_close: number | null
          pump1_open: number | null
          pump2_close: number | null
          pump2_open: number | null
          pump2_reading: number | null
          topup_note: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          date: string
          digital_close?: number | null
          digital_open?: number | null
          id?: string
          logged_by_id?: string | null
          logged_by_name?: string | null
          pump1_close?: number | null
          pump1_open?: number | null
          pump2_close?: number | null
          pump2_open?: number | null
          pump2_reading?: number | null
          topup_note?: string | null
        }
        Update: {
          branch_id?: string
          created_at?: string
          date?: string
          digital_close?: number | null
          digital_open?: number | null
          id?: string
          logged_by_id?: string | null
          logged_by_name?: string | null
          pump1_close?: number | null
          pump1_open?: number | null
          pump2_close?: number | null
          pump2_open?: number | null
          pump2_reading?: number | null
          topup_note?: string | null
        }
        Relationships: []
      }
      geotab_watchlist: {
        Row: {
          added_at: string
          installed_at: string | null
          installed_by: string | null
          plate: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          installed_at?: string | null
          installed_by?: string | null
          plate: string
        }
        Update: {
          added_at?: string
          installed_at?: string | null
          installed_by?: string | null
          plate?: string
        }
        Relationships: [
          {
            foreignKeyName: "geotab_watchlist_installed_by_fkey"
            columns: ["installed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      handoff_notes: {
        Row: {
          airport_flipping: boolean
          branch_id: string
          carry_over_cleared: number
          full_pages: number
          id: string
          last_page_entries: number
          logged_at: string
          logged_by: string
          logged_by_name: string
          lot_status: string
          morning_hours: number
          notes: string | null
          photo_url: string | null
          team_size: number
        }
        ComputedFields: never
        Insert: {
          airport_flipping?: boolean
          branch_id: string
          carry_over_cleared?: number
          full_pages?: number
          id?: string
          last_page_entries?: number
          logged_at?: string
          logged_by: string
          logged_by_name: string
          lot_status?: string
          morning_hours?: number
          notes?: string | null
          photo_url?: string | null
          team_size?: number
        }
        Update: {
          airport_flipping?: boolean
          branch_id?: string
          carry_over_cleared?: number
          full_pages?: number
          id?: string
          last_page_entries?: number
          logged_at?: string
          logged_by?: string
          logged_by_name?: string
          lot_status?: string
          morning_hours?: number
          notes?: string | null
          photo_url?: string | null
          team_size?: number
        }
        Relationships: []
      }
      holds: {
        Row: {
          branch_id: string
          cleaned_inhouse_logged_at: string | null
          created_at: string | null
          damage_description: string
          damage_zones: string[]
          detail_reason: string | null
          disposition: string | null
          flagged_at: string
          flagged_by_employee_id: string | null
          flagged_by_id: string
          flagged_by_name: string | null
          flagged_source: string | null
          hold_type: string
          hold_types: string[] | null
          id: string
          linked_hold_id: string | null
          mechanical_sub_type: string | null
          notes: string
          offstandard_linked: boolean | null
          photos: string[]
          resolved_types: string[]
          status: string
          vehicle_id: string
          zones_reviewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string
          cleaned_inhouse_logged_at?: string | null
          created_at?: string | null
          damage_description: string
          damage_zones?: string[]
          detail_reason?: string | null
          disposition?: string | null
          flagged_at: string
          flagged_by_employee_id?: string | null
          flagged_by_id: string
          flagged_by_name?: string | null
          flagged_source?: string | null
          hold_type?: string
          hold_types?: string[] | null
          id: string
          linked_hold_id?: string | null
          mechanical_sub_type?: string | null
          notes?: string
          offstandard_linked?: boolean | null
          photos?: string[]
          resolved_types?: string[]
          status: string
          vehicle_id: string
          zones_reviewed_at?: string | null
        }
        Update: {
          branch_id?: string
          cleaned_inhouse_logged_at?: string | null
          created_at?: string | null
          damage_description?: string
          damage_zones?: string[]
          detail_reason?: string | null
          disposition?: string | null
          flagged_at?: string
          flagged_by_employee_id?: string | null
          flagged_by_id?: string
          flagged_by_name?: string | null
          flagged_source?: string | null
          hold_type?: string
          hold_types?: string[] | null
          id?: string
          linked_hold_id?: string | null
          mechanical_sub_type?: string | null
          notes?: string
          offstandard_linked?: boolean | null
          photos?: string[]
          resolved_types?: string[]
          status?: string
          vehicle_id?: string
          zones_reviewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "holds_linked_hold_id_fkey"
            columns: ["linked_hold_id"]
            isOneToOne: false
            referencedRelation: "holds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holds_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_sessions: {
        Row: {
          branch_id: string
          created_at: string
          created_by: string
          entry_data: NonNullable<Json>
          exported_at: string | null
          id: string
          session_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          created_by: string
          entry_data?: NonNullable<Json>
          exported_at?: string | null
          id?: string
          session_date?: string
          updated_at?: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          created_by?: string
          entry_data?: NonNullable<Json>
          exported_at?: string | null
          id?: string
          session_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      issue_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          issue_id: string
          note: string | null
          photo_url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          issue_id: string
          note?: string | null
          photo_url?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          issue_id?: string
          note?: string | null
          photo_url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "issue_events_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "facility_issues"
            referencedColumns: ["id"]
          },
        ]
      }
      issue_faults: {
        Row: {
          clear_note: string | null
          cleared_at: string | null
          cleared_by: string | null
          id: string
          issue_id: string
          note: string
          opened_at: string
          opened_by: string
          photo_url: string | null
        }
        ComputedFields: never
        Insert: {
          clear_note?: string | null
          cleared_at?: string | null
          cleared_by?: string | null
          id?: string
          issue_id: string
          note: string
          opened_at?: string
          opened_by: string
          photo_url?: string | null
        }
        Update: {
          clear_note?: string | null
          cleared_at?: string | null
          cleared_by?: string | null
          id?: string
          issue_id?: string
          note?: string
          opened_at?: string
          opened_by?: string
          photo_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "issue_faults_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "facility_issues"
            referencedColumns: ["id"]
          },
        ]
      }
      lookup_recents: {
        Row: {
          looked_up_at: string
          user_id: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          looked_up_at?: string
          user_id: string
          vehicle_id: string
        }
        Update: {
          looked_up_at?: string
          user_id?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lookup_recents_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      lost_found: {
        Row: {
          branch_id: string
          description: string | null
          edited_at: string | null
          edited_by_name: string | null
          found_at: string
          found_by: string
          found_by_name: string
          id: string
          item_photo: string | null
          key_tag_photo: string | null
          license_plate: string | null
          location: string | null
          notes: string | null
          resolved_at: string | null
          status: string
          unit_number: string | null
          vehicle_make: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          description?: string | null
          edited_at?: string | null
          edited_by_name?: string | null
          found_at?: string
          found_by: string
          found_by_name: string
          id?: string
          item_photo?: string | null
          key_tag_photo?: string | null
          license_plate?: string | null
          location?: string | null
          notes?: string | null
          resolved_at?: string | null
          status?: string
          unit_number?: string | null
          vehicle_make?: string | null
        }
        Update: {
          branch_id?: string
          description?: string | null
          edited_at?: string | null
          edited_by_name?: string | null
          found_at?: string
          found_by?: string
          found_by_name?: string
          id?: string
          item_photo?: string | null
          key_tag_photo?: string | null
          license_plate?: string | null
          location?: string | null
          notes?: string | null
          resolved_at?: string | null
          status?: string
          unit_number?: string | null
          vehicle_make?: string | null
        }
        Relationships: []
      }
      lot_airport: {
        Row: {
          aisle: boolean
          aisle_at: string | null
          aisle_by: string | null
          cleans: number | null
          cleans_at: string | null
          cleans_by: string | null
          id: number
          returns: number | null
          returns_at: string | null
          returns_by: string | null
        }
        ComputedFields: never
        Insert: {
          aisle?: boolean
          aisle_at?: string | null
          aisle_by?: string | null
          cleans?: number | null
          cleans_at?: string | null
          cleans_by?: string | null
          id?: number
          returns?: number | null
          returns_at?: string | null
          returns_by?: string | null
        }
        Update: {
          aisle?: boolean
          aisle_at?: string | null
          aisle_by?: string | null
          cleans?: number | null
          cleans_at?: string | null
          cleans_by?: string | null
          id?: number
          returns?: number | null
          returns_at?: string | null
          returns_by?: string | null
        }
        Relationships: []
      }
      lot_airport_taps: {
        Row: {
          applied: boolean
          field: string
          id: number
          prev: number | null
          received_at: string
          tapped_at: string
          tapped_by: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          applied: boolean
          field: string
          id?: never
          prev?: number | null
          received_at?: string
          tapped_at: string
          tapped_by?: string | null
          value: number
        }
        Update: {
          applied?: boolean
          field?: string
          id?: never
          prev?: number | null
          received_at?: string
          tapped_at?: string
          tapped_by?: string | null
          value?: number
        }
        Relationships: []
      }
      lot_aisle: {
        Row: {
          cars: number
          id: number
          tapped_at: string | null
          tapped_by: string | null
        }
        ComputedFields: never
        Insert: {
          cars?: number
          id?: number
          tapped_at?: string | null
          tapped_by?: string | null
        }
        Update: {
          cars?: number
          id?: number
          tapped_at?: string | null
          tapped_by?: string | null
        }
        Relationships: []
      }
      lot_bay: {
        Row: {
          break_at: string | null
          break_kind: string
          break_note: string | null
          cleans: number
          cleans_at: string | null
          cleans_by: string | null
          dirties: number | null
          dirties_at: string | null
          dirties_by: string | null
          id: number
          used: number
          used_on: string | null
        }
        ComputedFields: never
        Insert: {
          break_at?: string | null
          break_kind?: string
          break_note?: string | null
          cleans?: number
          cleans_at?: string | null
          cleans_by?: string | null
          dirties?: number | null
          dirties_at?: string | null
          dirties_by?: string | null
          id?: number
          used?: number
          used_on?: string | null
        }
        Update: {
          break_at?: string | null
          break_kind?: string
          break_note?: string | null
          cleans?: number
          cleans_at?: string | null
          cleans_by?: string | null
          dirties?: number | null
          dirties_at?: string | null
          dirties_by?: string | null
          id?: number
          used?: number
          used_on?: string | null
        }
        Relationships: []
      }
      lot_bay_board: {
        Row: {
          body: string
          cleared_at: string | null
          created_at: string
          id: number
          lasts: string
          shift_day: string
        }
        ComputedFields: never
        Insert: {
          body: string
          cleared_at?: string | null
          created_at?: string
          id?: never
          lasts: string
          shift_day: string
        }
        Update: {
          body?: string
          cleared_at?: string | null
          created_at?: string
          id?: never
          lasts?: string
          shift_day?: string
        }
        Relationships: []
      }
      lot_bay_log: {
        Row: {
          added: boolean
          car: string | null
          exit: string | null
          exited_at: string | null
          hold_id: string | null
          id: number
          note: string | null
          odometer: number | null
          plate: string
          pulled_by: number | null
          redo_of: number | null
          sent_at_exit: boolean
          sent_up: boolean
          shift_day: string
          started_at: string
          started_by: string | null
          took_dirty: boolean
          unit_number: string | null
          vehicle_id: string
          was_exit: string | null
        }
        ComputedFields: never
        Insert: {
          added?: boolean
          car?: string | null
          exit?: string | null
          exited_at?: string | null
          hold_id?: string | null
          id?: never
          note?: string | null
          odometer?: number | null
          plate: string
          pulled_by?: number | null
          redo_of?: number | null
          sent_at_exit?: boolean
          sent_up?: boolean
          shift_day: string
          started_at?: string
          started_by?: string | null
          took_dirty?: boolean
          unit_number?: string | null
          vehicle_id: string
          was_exit?: string | null
        }
        Update: {
          added?: boolean
          car?: string | null
          exit?: string | null
          exited_at?: string | null
          hold_id?: string | null
          id?: never
          note?: string | null
          odometer?: number | null
          plate?: string
          pulled_by?: number | null
          redo_of?: number | null
          sent_at_exit?: boolean
          sent_up?: boolean
          shift_day?: string
          started_at?: string
          started_by?: string | null
          took_dirty?: boolean
          unit_number?: string | null
          vehicle_id?: string
          was_exit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lot_bay_log_hold_id_fkey"
            columns: ["hold_id"]
            isOneToOne: false
            referencedRelation: "holds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_bay_log_pulled_by_fkey"
            columns: ["pulled_by"]
            isOneToOne: false
            referencedRelation: "lot_bay_log"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_bay_log_redo_of_fkey"
            columns: ["redo_of"]
            isOneToOne: false
            referencedRelation: "lot_bay_log"
            referencedColumns: ["id"]
          },
        ]
      }
      lot_bay_standby: {
        Row: {
          car: string | null
          id: number
          loaded_at: string
          loaded_by: string | null
          plate: string
          shift_day: string
          unit_number: string | null
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          car?: string | null
          id?: number
          loaded_at?: string
          loaded_by?: string | null
          plate: string
          shift_day: string
          unit_number?: string | null
          vehicle_id: string
        }
        Update: {
          car?: string | null
          id?: number
          loaded_at?: string
          loaded_by?: string | null
          plate?: string
          shift_day?: string
          unit_number?: string | null
          vehicle_id?: string
        }
        Relationships: []
      }
      lot_bay_taps: {
        Row: {
          id: number
          kind: string
          prev: number | null
          tapped_at: string
          tapped_by: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          id?: never
          kind: string
          prev?: number | null
          tapped_at?: string
          tapped_by?: string | null
          value: number
        }
        Update: {
          id?: never
          kind?: string
          prev?: number | null
          tapped_at?: string
          tapped_by?: string | null
          value?: number
        }
        Relationships: []
      }
      lot_crew: {
        Row: {
          day: string
          state: string
          tapped_at: string
          tapped_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          state: string
          tapped_at?: string
          tapped_by?: string | null
          user_id: string
        }
        Update: {
          day?: string
          state?: string
          tapped_at?: string
          tapped_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      lot_crew_left_off: {
        Row: {
          left_at: string
          left_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          left_at?: string
          left_by?: string | null
          user_id: string
        }
        Update: {
          left_at?: string
          left_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      lot_stalls: {
        Row: {
          num: number
          run: string
          stall: string
          state: string | null
          tapped_at: string | null
          tapped_by: string | null
        }
        ComputedFields: never
        Insert: {
          num: number
          run: string
          stall: string
          state?: string | null
          tapped_at?: string | null
          tapped_by?: string | null
        }
        Update: {
          num?: number
          run?: string
          stall?: string
          state?: string | null
          tapped_at?: string | null
          tapped_by?: string | null
        }
        Relationships: []
      }
      lot_taps: {
        Row: {
          id: number
          kind: string
          prev_state: string | null
          stall: string | null
          state: string | null
          tapped_at: string
          tapped_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          kind: string
          prev_state?: string | null
          stall?: string | null
          state?: string | null
          tapped_at?: string
          tapped_by?: string | null
        }
        Update: {
          id?: never
          kind?: string
          prev_state?: string | null
          stall?: string | null
          state?: string | null
          tapped_at?: string
          tapped_by?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          branch_id: string
          created_at: string
          icon: string
          id: string
          is_read: boolean
          metadata: Json | null
          read_by: string[]
          recipient_roles: string[]
          recipient_user_id: string | null
          severity: string
          text: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          icon: string
          id?: string
          is_read?: boolean
          metadata?: Json | null
          read_by?: string[]
          recipient_roles: string[]
          recipient_user_id?: string | null
          severity?: string
          text: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          icon?: string
          id?: string
          is_read?: boolean
          metadata?: Json | null
          read_by?: string[]
          recipient_roles?: string[]
          recipient_user_id?: string | null
          severity?: string
          text?: string
        }
        Relationships: []
      }
      odometer_readings: {
        Row: {
          entered_at: string
          entered_by: string | null
          id: number
          km: number
          read_at: string
          replaced_at: string | null
          replaced_km: number | null
          source: string
          vehicle_id: string
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          entered_at?: string
          entered_by?: string | null
          id?: number
          km: number
          read_at: string
          replaced_at?: string | null
          replaced_km?: number | null
          source?: string
          vehicle_id: string
          voided_at?: string | null
        }
        Update: {
          entered_at?: string
          entered_by?: string | null
          id?: number
          km?: number
          read_at?: string
          replaced_at?: string | null
          replaced_km?: number | null
          source?: string
          vehicle_id?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "odometer_readings_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      off_standard_entries: {
        Row: {
          auto_from_trip: boolean
          backdate_approved_at: string | null
          backdate_approved_by: string | null
          branch_id: string
          created_at: string
          date: string
          edit_requested_at: string | null
          edit_requested_by: string | null
          edit_reviewed_at: string | null
          edit_reviewed_by: string | null
          edit_staff_note: string | null
          edit_status: string | null
          edited_end_time: string | null
          edv_exterior: boolean
          edv_interior: boolean
          edv_plate: string | null
          explanation: string | null
          id: string
          is_backdated: boolean | null
          linked_hold_id: string | null
          minutes: number | null
          preset_reason: string | null
          reason: string
          start_time: string
          status: string
          stop_time: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_from_trip?: boolean
          backdate_approved_at?: string | null
          backdate_approved_by?: string | null
          branch_id?: string
          created_at?: string
          date: string
          edit_requested_at?: string | null
          edit_requested_by?: string | null
          edit_reviewed_at?: string | null
          edit_reviewed_by?: string | null
          edit_staff_note?: string | null
          edit_status?: string | null
          edited_end_time?: string | null
          edv_exterior?: boolean
          edv_interior?: boolean
          edv_plate?: string | null
          explanation?: string | null
          id?: string
          is_backdated?: boolean | null
          linked_hold_id?: string | null
          minutes?: number | null
          preset_reason?: string | null
          reason: string
          start_time: string
          status?: string
          stop_time?: string | null
          user_id: string
        }
        Update: {
          auto_from_trip?: boolean
          backdate_approved_at?: string | null
          backdate_approved_by?: string | null
          branch_id?: string
          created_at?: string
          date?: string
          edit_requested_at?: string | null
          edit_requested_by?: string | null
          edit_reviewed_at?: string | null
          edit_reviewed_by?: string | null
          edit_staff_note?: string | null
          edit_status?: string | null
          edited_end_time?: string | null
          edv_exterior?: boolean
          edv_interior?: boolean
          edv_plate?: string | null
          explanation?: string | null
          id?: string
          is_backdated?: boolean | null
          linked_hold_id?: string | null
          minutes?: number | null
          preset_reason?: string | null
          reason?: string
          start_time?: string
          status?: string
          stop_time?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "off_standard_entries_linked_hold_id_fkey"
            columns: ["linked_hold_id"]
            isOneToOne: false
            referencedRelation: "holds"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_events: {
        Row: {
          created_at: string
          event_date: string
          event_time: string | null
          id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_date: string
          event_time?: string | null
          id?: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_date?: string
          event_time?: string | null
          id?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      plate_watches: {
        Row: {
          branch_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          plate: string
          reason: string
          resolved_at: string | null
          resolved_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          plate: string
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Update: {
          branch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          plate?: string
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          branch_id: string
          created_at: string
          employee_id: string
          id: string
          name: string
          quick_start_order: string[] | null
          role: string
          roster_only: boolean
          utility: boolean
          work_days: number[] | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          employee_id: string
          id: string
          name: string
          quick_start_order?: string[] | null
          role: string
          roster_only?: boolean
          utility?: boolean
          work_days?: number[] | null
        }
        Update: {
          branch_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          name?: string
          quick_start_order?: string[] | null
          role?: string
          roster_only?: boolean
          utility?: boolean
          work_days?: number[] | null
        }
        Relationships: []
      }
      releases: {
        Row: {
          actual_return: string | null
          approved_at: string
          approved_by_id: string
          created_at: string | null
          expected_return: string | null
          hold_id: string
          id: string
          notes: string
          override_authorization: string | null
          reason: string
          release_method: string
          release_type: string
        }
        ComputedFields: never
        Insert: {
          actual_return?: string | null
          approved_at: string
          approved_by_id: string
          created_at?: string | null
          expected_return?: string | null
          hold_id: string
          id: string
          notes?: string
          override_authorization?: string | null
          reason: string
          release_method?: string
          release_type?: string
        }
        Update: {
          actual_return?: string | null
          approved_at?: string
          approved_by_id?: string
          created_at?: string | null
          expected_return?: string | null
          hold_id?: string
          id?: string
          notes?: string
          override_authorization?: string | null
          reason?: string
          release_method?: string
          release_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "releases_hold_id_fkey"
            columns: ["hold_id"]
            isOneToOne: false
            referencedRelation: "holds"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_classes: {
        Row: {
          code: string
          created_at: string
          label: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          label?: string | null
          sort_order?: number
        }
        Update: {
          code?: string
          created_at?: string
          label?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      repairs: {
        Row: {
          created_at: string
          hold_id: string
          id: string
          notes: string
          outcome: string
          repaired_at: string
          repaired_by_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hold_id: string
          id: string
          notes?: string
          outcome?: string
          repaired_at: string
          repaired_by_id: string
        }
        Update: {
          created_at?: string
          hold_id?: string
          id?: string
          notes?: string
          outcome?: string
          repaired_at?: string
          repaired_by_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "repairs_hold_id_fkey"
            columns: ["hold_id"]
            isOneToOne: false
            referencedRelation: "holds"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_checkpoints: {
        Row: {
          branch_id: string
          checkpoint_type: string
          created_at: string
          date: string
          full_pages: number
          id: string
          last_page_entries: number
          logged_at: string
          logged_by: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string
          checkpoint_type?: string
          created_at?: string
          date: string
          full_pages?: number
          id?: string
          last_page_entries?: number
          logged_at?: string
          logged_by: string
        }
        Update: {
          branch_id?: string
          checkpoint_type?: string
          created_at?: string
          date?: string
          full_pages?: number
          id?: string
          last_page_entries?: number
          logged_at?: string
          logged_by?: string
        }
        Relationships: []
      }
      shift_summaries: {
        Row: {
          branch_id: string
          date: string
          first_activity_at: string | null
          holds_flagged: number
          id: string
          off_standard_breakdown: Json | null
          off_standard_minutes: number
          pump2_drift: string | null
          saved_at: string
          trip_count: number
          trip_minutes: number
          user_id: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          date: string
          first_activity_at?: string | null
          holds_flagged?: number
          id?: string
          off_standard_breakdown?: Json | null
          off_standard_minutes?: number
          pump2_drift?: string | null
          saved_at?: string
          trip_count?: number
          trip_minutes?: number
          user_id: string
          user_name: string
        }
        Update: {
          branch_id?: string
          date?: string
          first_activity_at?: string | null
          holds_flagged?: number
          id?: string
          off_standard_breakdown?: Json | null
          off_standard_minutes?: number
          pump2_drift?: string | null
          saved_at?: string
          trip_count?: number
          trip_minutes?: number
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
      shifts: {
        Row: {
          actual_end_time: string | null
          actual_start_time: string | null
          attendance: string | null
          branch_id: string | null
          break_minutes: number | null
          created_at: string
          date: string
          end_time: string | null
          extra_blocks: Json | null
          id: string
          is_stat: boolean
          notes: string | null
          pto_alternate_date: string | null
          pto_approved: boolean
          shift_type: string
          start_time: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_end_time?: string | null
          actual_start_time?: string | null
          attendance?: string | null
          branch_id?: string | null
          break_minutes?: number | null
          created_at?: string
          date: string
          end_time?: string | null
          extra_blocks?: Json | null
          id?: string
          is_stat?: boolean
          notes?: string | null
          pto_alternate_date?: string | null
          pto_approved?: boolean
          shift_type: string
          start_time?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_end_time?: string | null
          actual_start_time?: string | null
          attendance?: string | null
          branch_id?: string | null
          break_minutes?: number | null
          created_at?: string
          date?: string
          end_time?: string | null
          extra_blocks?: Json | null
          id?: string
          is_stat?: boolean
          notes?: string | null
          pto_alternate_date?: string | null
          pto_approved?: boolean
          shift_type?: string
          start_time?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      unknown_class_codes: {
        Row: {
          code: string
          id: string
          plate: string | null
          seen_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          plate?: string | null
          seen_at?: string
        }
        Update: {
          code?: string
          id?: string
          plate?: string | null
          seen_at?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          avatar: string | null
          prefs: Json | null
          sidebar: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          prefs?: Json | null
          sidebar?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar?: string | null
          prefs?: Json | null
          sidebar?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_pto: {
        Row: {
          pto_entitlement: number
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          pto_entitlement?: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          pto_entitlement?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      vehicle_changes: {
        Row: {
          actor: string | null
          changed: NonNullable<Json>
          changed_at: string
          id: string
          op: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          changed: NonNullable<Json>
          changed_at?: string
          id?: string
          op: string
          vehicle_id: string
        }
        Update: {
          actor?: string | null
          changed?: NonNullable<Json>
          changed_at?: string
          id?: string
          op?: string
          vehicle_id?: string
        }
        Relationships: []
      }
      vehicle_checkins: {
        Row: {
          branch_id: string
          checked_in_at: string
          checked_in_by_id: string
          checked_in_by_name: string
          condition_notes: string | null
          ev_adapter_status: string | null
          ev_cable_status: string | null
          exterior_condition: string
          fuel_level: number | null
          id: string
          interior_condition: string
          mileage: number | null
          notes: string | null
          photo_count: number
          routing: string
          vehicle_id: string | null
          vehicle_plate: string
          vehicle_unit: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          checked_in_at?: string
          checked_in_by_id: string
          checked_in_by_name: string
          condition_notes?: string | null
          ev_adapter_status?: string | null
          ev_cable_status?: string | null
          exterior_condition: string
          fuel_level?: number | null
          id?: string
          interior_condition: string
          mileage?: number | null
          notes?: string | null
          photo_count?: number
          routing: string
          vehicle_id?: string | null
          vehicle_plate: string
          vehicle_unit: string
        }
        Update: {
          branch_id?: string
          checked_in_at?: string
          checked_in_by_id?: string
          checked_in_by_name?: string
          condition_notes?: string | null
          ev_adapter_status?: string | null
          ev_cable_status?: string | null
          exterior_condition?: string
          fuel_level?: number | null
          id?: string
          interior_condition?: string
          mileage?: number | null
          notes?: string | null
          photo_count?: number
          routing?: string
          vehicle_id?: string | null
          vehicle_plate?: string
          vehicle_unit?: string
        }
        Relationships: []
      }
      vehicle_class_codex: {
        Row: {
          code: string
          make: string
          model: string
          taught_at: string
          taught_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          make: string
          model: string
          taught_at?: string
          taught_by?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          make?: string
          model?: string
          taught_at?: string
          taught_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      vehicle_identifiers: {
        Row: {
          confirmed: boolean
          confirmed_at: string | null
          confirmed_by: string | null
          id: string
          plate: string
          unit_number: string
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean
          confirmed_at?: string | null
          confirmed_by?: string | null
          id?: string
          plate: string
          unit_number: string
        }
        Update: {
          confirmed?: boolean
          confirmed_at?: string | null
          confirmed_by?: string | null
          id?: string
          plate?: string
          unit_number?: string
        }
        Relationships: []
      }
      vehicle_registry: {
        Row: {
          arrived_at: string | null
          branch_id: string
          cleaned_at: string | null
          color: string | null
          created_at: string
          date: string
          dispatched_at: string | null
          id: string
          make: string | null
          model: string | null
          needs_review: boolean
          plate: string | null
          unit_number: string | null
          vehicle_id: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          arrived_at?: string | null
          branch_id: string
          cleaned_at?: string | null
          color?: string | null
          created_at?: string
          date?: string
          dispatched_at?: string | null
          id?: string
          make?: string | null
          model?: string | null
          needs_review?: boolean
          plate?: string | null
          unit_number?: string | null
          vehicle_id?: string | null
          year?: number | null
        }
        Update: {
          arrived_at?: string | null
          branch_id?: string
          cleaned_at?: string | null
          color?: string | null
          created_at?: string
          date?: string
          dispatched_at?: string | null
          id?: string
          make?: string | null
          model?: string | null
          needs_review?: boolean
          plate?: string | null
          unit_number?: string | null
          vehicle_id?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_registry_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_sightings: {
        Row: {
          branch_id: string | null
          id: number
          plate: string
          seen_at: string
          seen_by_id: string | null
          seen_by_name: string | null
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          id?: number
          plate: string
          seen_at?: string
          seen_by_id?: string | null
          seen_by_name?: string | null
          vehicle_id?: string | null
        }
        Update: {
          branch_id?: string | null
          id?: number
          plate?: string
          seen_at?: string
          seen_by_id?: string | null
          seen_by_name?: string | null
          vehicle_id?: string | null
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          archived_at: string | null
          archived_by_id: string | null
          branch_id: string | null
          class_code: string | null
          color: string
          cover_photo_url: string | null
          created_at: string | null
          edit_reviewed_at: string | null
          edit_reviewed_by: string | null
          edit_status: string | null
          edit_suggested_at: string | null
          edit_suggested_by: string | null
          edit_suggested_plate: string | null
          edit_suggested_unit: string | null
          edit_suggestion_note: string | null
          ev_last_updated_at: string | null
          ev_last_updated_by: string | null
          field_sources: NonNullable<Json>
          has_j1772_adapter: boolean | null
          has_mobile_cable: boolean | null
          id: string
          is_hybrid: boolean
          is_tesla: boolean
          is_us: boolean
          key_count: number | null
          keytag_audit_result: string | null
          keytag_audited_at: string | null
          keytag_audited_by: string | null
          keytag_photo_confirmed_at: string | null
          keytag_photo_confirmed_by: string | null
          keytag_photo_rotation: number
          keytag_photo_url: string | null
          license_plate: string
          make: string
          model: string
          note: string | null
          note_at: string | null
          odometer: number | null
          odometer_at: string | null
          on_lot_checked_at: string | null
          on_lot_present: boolean | null
          owning_area: string | null
          rental_class: string | null
          status: string
          unit_number: string | null
          updated_at: string | null
          vin_last9: string | null
          vin_source: string | null
          winter_tires: boolean | null
          winter_tires_at: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by_id?: string | null
          branch_id?: string | null
          class_code?: string | null
          color: string
          cover_photo_url?: string | null
          created_at?: string | null
          edit_reviewed_at?: string | null
          edit_reviewed_by?: string | null
          edit_status?: string | null
          edit_suggested_at?: string | null
          edit_suggested_by?: string | null
          edit_suggested_plate?: string | null
          edit_suggested_unit?: string | null
          edit_suggestion_note?: string | null
          ev_last_updated_at?: string | null
          ev_last_updated_by?: string | null
          field_sources?: NonNullable<Json>
          has_j1772_adapter?: boolean | null
          has_mobile_cable?: boolean | null
          id: string
          is_hybrid?: boolean
          is_tesla?: boolean
          is_us?: boolean
          key_count?: number | null
          keytag_audit_result?: string | null
          keytag_audited_at?: string | null
          keytag_audited_by?: string | null
          keytag_photo_confirmed_at?: string | null
          keytag_photo_confirmed_by?: string | null
          keytag_photo_rotation?: number
          keytag_photo_url?: string | null
          license_plate: string
          make: string
          model: string
          note?: string | null
          note_at?: string | null
          odometer?: number | null
          odometer_at?: string | null
          on_lot_checked_at?: string | null
          on_lot_present?: boolean | null
          owning_area?: string | null
          rental_class?: string | null
          status: string
          unit_number?: string | null
          updated_at?: string | null
          vin_last9?: string | null
          vin_source?: string | null
          winter_tires?: boolean | null
          winter_tires_at?: string | null
          year: number
        }
        Update: {
          archived_at?: string | null
          archived_by_id?: string | null
          branch_id?: string | null
          class_code?: string | null
          color?: string
          cover_photo_url?: string | null
          created_at?: string | null
          edit_reviewed_at?: string | null
          edit_reviewed_by?: string | null
          edit_status?: string | null
          edit_suggested_at?: string | null
          edit_suggested_by?: string | null
          edit_suggested_plate?: string | null
          edit_suggested_unit?: string | null
          edit_suggestion_note?: string | null
          ev_last_updated_at?: string | null
          ev_last_updated_by?: string | null
          field_sources?: NonNullable<Json>
          has_j1772_adapter?: boolean | null
          has_mobile_cable?: boolean | null
          id?: string
          is_hybrid?: boolean
          is_tesla?: boolean
          is_us?: boolean
          key_count?: number | null
          keytag_audit_result?: string | null
          keytag_audited_at?: string | null
          keytag_audited_by?: string | null
          keytag_photo_confirmed_at?: string | null
          keytag_photo_confirmed_by?: string | null
          keytag_photo_rotation?: number
          keytag_photo_url?: string | null
          license_plate?: string
          make?: string
          model?: string
          note?: string | null
          note_at?: string | null
          odometer?: number | null
          odometer_at?: string | null
          on_lot_checked_at?: string | null
          on_lot_present?: boolean | null
          owning_area?: string | null
          rental_class?: string | null
          status?: string
          unit_number?: string | null
          updated_at?: string | null
          vin_last9?: string | null
          vin_source?: string | null
          winter_tires?: boolean | null
          winter_tires_at?: string | null
          year?: number
        }
        Relationships: []
      }
      vsa_trips: {
        Row: {
          arrive_location: string | null
          arrive_time: string | null
          auth_type: string | null
          branch_id: string | null
          condition: string | null
          created_at: string | null
          depart_location: string
          depart_time: string
          driver_id: string
          ev_adapter_status: string | null
          ev_cable_status: string | null
          fuel_on_arrival: string | null
          id: string
          is_shuttle: boolean | null
          is_vsa_interruption: boolean | null
          notes: string | null
          one_way: boolean
          queue_at_arrival: string | null
          queue_at_departure: string | null
          reason: string | null
          status: string
          trip_type: string
          vehicle_plate: string | null
          vehicle_unit: string | null
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          arrive_location?: string | null
          arrive_time?: string | null
          auth_type?: string | null
          branch_id?: string | null
          condition?: string | null
          created_at?: string | null
          depart_location: string
          depart_time: string
          driver_id: string
          ev_adapter_status?: string | null
          ev_cable_status?: string | null
          fuel_on_arrival?: string | null
          id: string
          is_shuttle?: boolean | null
          is_vsa_interruption?: boolean | null
          notes?: string | null
          one_way?: boolean
          queue_at_arrival?: string | null
          queue_at_departure?: string | null
          reason?: string | null
          status?: string
          trip_type: string
          vehicle_plate?: string | null
          vehicle_unit?: string | null
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          arrive_location?: string | null
          arrive_time?: string | null
          auth_type?: string | null
          branch_id?: string | null
          condition?: string | null
          created_at?: string | null
          depart_location?: string
          depart_time?: string
          driver_id?: string
          ev_adapter_status?: string | null
          ev_cable_status?: string | null
          fuel_on_arrival?: string | null
          id?: string
          is_shuttle?: boolean | null
          is_vsa_interruption?: boolean | null
          notes?: string | null
          one_way?: boolean
          queue_at_arrival?: string | null
          queue_at_departure?: string | null
          reason?: string | null
          status?: string
          trip_type?: string
          vehicle_plate?: string | null
          vehicle_unit?: string | null
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: []
      }
      washbay_backfill_logs: {
        Row: {
          branch_id: string
          carry_over: number
          cars_remaining: number
          clean_not_picked_up: number
          date: string
          entered_at: string
          entered_by: string
          full_pages: number
          id: string
          last_page_entries: number
          overtime_hours: number
          team_size: number
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          carry_over?: number
          cars_remaining?: number
          clean_not_picked_up?: number
          date: string
          entered_at?: string
          entered_by: string
          full_pages?: number
          id?: string
          last_page_entries?: number
          overtime_hours?: number
          team_size?: number
        }
        Update: {
          branch_id?: string
          carry_over?: number
          cars_remaining?: number
          clean_not_picked_up?: number
          date?: string
          entered_at?: string
          entered_by?: string
          full_pages?: number
          id?: string
          last_page_entries?: number
          overtime_hours?: number
          team_size?: number
        }
        Relationships: []
      }
      washbay_logs: {
        Row: {
          airport_flipping: boolean
          branch_id: string
          carry_over: number
          cars_remaining: number
          clean_not_picked_up: number
          date: string
          deferred_completions: number
          full_pages: number
          id: string
          last_page_entries: number
          logged_at: string
          logged_by: string
          lot_status: string
          non_rentables_fuelled: number
          non_rentables_note: string | null
          overtime_hours: number
          photo_url: string | null
          shift_hours: number
          team_size: number
        }
        ComputedFields: never
        Insert: {
          airport_flipping?: boolean
          branch_id: string
          carry_over?: number
          cars_remaining?: number
          clean_not_picked_up?: number
          date: string
          deferred_completions?: number
          full_pages?: number
          id?: string
          last_page_entries?: number
          logged_at?: string
          logged_by: string
          lot_status?: string
          non_rentables_fuelled?: number
          non_rentables_note?: string | null
          overtime_hours?: number
          photo_url?: string | null
          shift_hours?: number
          team_size: number
        }
        Update: {
          airport_flipping?: boolean
          branch_id?: string
          carry_over?: number
          cars_remaining?: number
          clean_not_picked_up?: number
          date?: string
          deferred_completions?: number
          full_pages?: number
          id?: string
          last_page_entries?: number
          logged_at?: string
          logged_by?: string
          lot_status?: string
          non_rentables_fuelled?: number
          non_rentables_note?: string | null
          overtime_hours?: number
          photo_url?: string | null
          shift_hours?: number
          team_size?: number
        }
        Relationships: []
      }
      whiteboard_notes: {
        Row: {
          active_months: number[] | null
          archived_at: string | null
          archived_by_id: string | null
          author_id: string
          author_name: string
          author_role: string
          body: string
          branch_id: string
          created_at: string
          id: string
          section: string
          status: string
          trigger_type: string
        }
        ComputedFields: never
        Insert: {
          active_months?: number[] | null
          archived_at?: string | null
          archived_by_id?: string | null
          author_id: string
          author_name?: string
          author_role?: string
          body: string
          branch_id: string
          created_at?: string
          id?: string
          section: string
          status?: string
          trigger_type?: string
        }
        Update: {
          active_months?: number[] | null
          archived_at?: string | null
          archived_by_id?: string | null
          author_id?: string
          author_name?: string
          author_role?: string
          body?: string
          branch_id?: string
          created_at?: string
          id?: string
          section?: string
          status?: string
          trigger_type?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bay_log_shift_day: { Args: { ts: string }; Returns: string }
      get_my_branch_id: { Args: Record<PropertyKey, never>; Returns: string }
      give_away_shift: {
        Args: {
          p_giver_id: string
          p_note?: string
          p_taker_id: string
          p_taker_shift_id?: string
        }
        Returns: {
          actual_end_time: string | null
          actual_start_time: string | null
          attendance: string | null
          branch_id: string | null
          break_minutes: number | null
          created_at: string
          date: string
          end_time: string | null
          extra_blocks: Json | null
          id: string
          is_stat: boolean
          notes: string | null
          pto_alternate_date: string | null
          pto_approved: boolean
          shift_type: string
          start_time: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      is_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_notification_read: {
        Args: { p_notification_id: string; p_user_id: string }
        Returns: undefined
      }
      promote_roster_staff: {
        Args: { p_employee_id: string; p_roster_id: string }
        Returns: {
          branch_id: string
          created_at: string
          employee_id: string
          id: string
          name: string
          quick_start_order: string[] | null
          role: string
          roster_only: boolean
          utility: boolean
          work_days: number[] | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_sheet_odometer: {
        Args: {
          p_branch: string
          p_by_id: string
          p_by_name: string
          p_day_end: string
          p_day_start: string
          p_force?: boolean
          p_km: number
          p_read_at: string
          p_vehicle: string
        }
        Returns: Json
      }
      swap_shift_content: {
        Args: { p_a_id: string; p_b_id: string; p_note?: string }
        Returns: {
          actual_end_time: string | null
          actual_start_time: string | null
          attendance: string | null
          branch_id: string | null
          break_minutes: number | null
          created_at: string
          date: string
          end_time: string | null
          extra_blocks: Json | null
          id: string
          is_stat: boolean
          notes: string | null
          pto_alternate_date: string | null
          pto_approved: boolean
          shift_type: string
          start_time: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      take_back_odometer: {
        Args: { p_at: string; p_km: number; p_vehicle: string }
        Returns: Json
      }
      undo_sheet_odometer: {
        Args: { p_reading: number; p_sighting?: number }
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
