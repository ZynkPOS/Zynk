// Tipos gerados pelo Supabase CLI ou manualmente baseados no schema
export interface Database {
  public: {
    Tables: {
      customers: {
        Row: {
          id: string;
          name: string;
          document: string | null;
          email: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          document?: string | null;
          email?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          document?: string | null;
          email?: string | null;
          created_at?: string;
        };
      };
      licenses: {
        Row: {
          id: string;
          customer_id: string;
          plan: 'trial' | 'basic' | 'pro' | 'enterprise';
          status: 'active' | 'expired' | 'revoked' | 'pending';
          key: string;
          seats: number;
          devices_limit: number;
          valid_from: string;
          valid_to: string;
          grace_days: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          plan: 'trial' | 'basic' | 'pro' | 'enterprise';
          status?: 'active' | 'expired' | 'revoked' | 'pending';
          key: string;
          seats?: number;
          devices_limit?: number;
          valid_from?: string;
          valid_to: string;
          grace_days?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          plan?: 'trial' | 'basic' | 'pro' | 'enterprise';
          status?: 'active' | 'expired' | 'revoked' | 'pending';
          key?: string;
          seats?: number;
          devices_limit?: number;
          valid_from?: string;
          valid_to?: string;
          grace_days?: number;
          created_at?: string;
        };
      };
      activations: {
        Row: {
          id: string;
          license_id: string;
          device_fingerprint: string;
          hostname: string | null;
          os: string | null;
          activated_at: string;
          last_check_at: string | null;
          status: 'active' | 'blocked';
        };
        Insert: {
          id?: string;
          license_id: string;
          device_fingerprint: string;
          hostname?: string | null;
          os?: string | null;
          activated_at?: string;
          last_check_at?: string | null;
          status?: 'active' | 'blocked';
        };
        Update: {
          id?: string;
          license_id?: string;
          device_fingerprint?: string;
          hostname?: string | null;
          os?: string | null;
          activated_at?: string;
          last_check_at?: string | null;
          status?: 'active' | 'blocked';
        };
      };
      stores: {
        Row: {
          id: string;
          customer_id: string;
          name: string;
          cnpj: string | null;
          address: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          name: string;
          cnpj?: string | null;
          address?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          name?: string;
          cnpj?: string | null;
          address?: string | null;
          created_at?: string;
        };
      };
      products: {
        Row: {
          id: string;
          store_id: string;
          sku: string | null;
          name: string;
          ncm: string | null;
          price: number;
          stock: number;
          active: boolean;
        };
        Insert: {
          id?: string;
          store_id: string;
          sku?: string | null;
          name: string;
          ncm?: string | null;
          price?: number;
          stock?: number;
          active?: boolean;
        };
        Update: {
          id?: string;
          store_id?: string;
          sku?: string | null;
          name?: string;
          ncm?: string | null;
          price?: number;
          stock?: number;
          active?: boolean;
        };
      };
      sales: {
        Row: {
          id: string;
          store_id: string;
          user_id: string | null;
          total: number;
          payment_method: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          user_id?: string | null;
          total?: number;
          payment_method?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          user_id?: string | null;
          total?: number;
          payment_method?: string | null;
          created_at?: string;
        };
      };
      sale_items: {
        Row: {
          id: string;
          sale_id: string;
          product_id: string;
          qty: number;
          unit_price: number;
          subtotal: number;
        };
        Insert: {
          id?: string;
          sale_id: string;
          product_id: string;
          qty: number;
          unit_price: number;
        };
        Update: {
          id?: string;
          sale_id?: string;
          product_id?: string;
          qty?: number;
          unit_price?: number;
        };
      };
      profiles: {
        Row: {
          user_id: string;
          customer_id: string;
          role: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          customer_id: string;
          role?: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          customer_id?: string;
          role?: string;
          created_at?: string;
        };
      };
      events: {
        Row: {
          id: string;
          type: string;
          payload: Record<string, unknown> | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          type: string;
          payload?: Record<string, unknown> | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          type?: string;
          payload?: Record<string, unknown> | null;
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      issue_license: {
        Args: {
          p_customer: string;
          p_plan: 'trial' | 'basic' | 'pro' | 'enterprise';
          p_seats: number;
          p_devices: number;
          p_valid_from: string;
          p_valid_to: string;
        };
        Returns: string;
      };
      rotate_license_key: {
        Args: {
          p_license: string;
        };
        Returns: string;
      };
      register_activation: {
        Args: {
          p_key: string;
          p_fingerprint: string;
          p_hostname: string;
          p_os: string;
        };
        Returns: string;
      };
      heartbeat: {
        Args: {
          p_activation: string;
        };
        Returns: void;
      };
    };
    Enums: {
      plan_type: 'trial' | 'basic' | 'pro' | 'enterprise';
      license_status: 'active' | 'expired' | 'revoked' | 'pending';
      activation_status: 'active' | 'blocked';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}