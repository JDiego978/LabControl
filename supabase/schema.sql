-- ============================================================
-- LabControl — Schema completo
-- Ejecutar en una Supabase nueva para configurar un colegio
-- ============================================================

-- ── Extensiones ──────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Tabla: profiles ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   text NOT NULL,
  role        text NOT NULL DEFAULT 'profesor'
              CHECK (role IN ('encargado','auxiliar','profesor')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ── Tabla: locations ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS locations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  notes      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ── Tabla: suppliers ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS suppliers (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  contact    text,
  email      text,
  phone      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ── Tabla: items ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code          text NOT NULL UNIQUE,
  name          text NOT NULL,
  category      text NOT NULL CHECK (category IN ('reactivo','equipo','vidrio','consumible')),
  location_id   uuid REFERENCES locations(id) ON DELETE SET NULL,
  unit          text NOT NULL DEFAULT 'unidad',
  stock_current numeric NOT NULL DEFAULT 0,
  stock_minimum numeric NOT NULL DEFAULT 0,
  description   text,
  active        boolean NOT NULL DEFAULT true,
  image_url     text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ── Tabla: chemical_details ──────────────────────────────────
CREATE TABLE IF NOT EXISTS chemical_details (
  item_id         uuid PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
  formula         text,
  cas_number      text,
  concentration   text,
  purity          numeric,
  physical_state  text CHECK (physical_state IN ('solido','liquido','gas')),
  expiration_date date,
  ghs_hazards     text[] NOT NULL DEFAULT '{}',
  sds_url         text,
  is_controlled   boolean NOT NULL DEFAULT false,
  control_notes   text,
  lot_number      text,
  supplier_id     uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  manufacturer    text
);

-- ── Tabla: equipment_details ─────────────────────────────────
CREATE TABLE IF NOT EXISTS equipment_details (
  item_id          uuid PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
  brand            text,
  model            text,
  serial_number    text,
  purchase_date    date,
  last_maintenance date,
  next_maintenance date,
  status           text NOT NULL DEFAULT 'disponible'
                   CHECK (status IN ('disponible','en_uso','en_reparacion','dado_de_baja'))
);

-- ── Tabla: glassware_details ─────────────────────────────────
CREATE TABLE IF NOT EXISTS glassware_details (
  item_id     uuid PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
  capacity_ml numeric,
  material    text,
  condition   text NOT NULL DEFAULT 'bueno'
              CHECK (condition IN ('bueno','danado','dado_de_baja'))
);

-- ── Tabla: kardex ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS kardex (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id         uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  movement_type   text NOT NULL CHECK (movement_type IN ('entrada','salida','ajuste','baja')),
  quantity        numeric NOT NULL,
  stock_before    numeric NOT NULL,
  stock_after     numeric NOT NULL,
  reason          text NOT NULL,
  user_id         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes           text,
  supplier_id     uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  invoice_number  text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ── Tabla: requests ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status          text NOT NULL DEFAULT 'pendiente'
                  CHECK (status IN ('pendiente','aprobado','rechazado','entregado','cancelado')),
  practice_name   text,
  class_group     text,
  required_date   date,
  notes           text,
  rejection_reason text,
  guide_url       text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- ── Tabla: request_items ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS request_items (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id         uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  item_id            uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  quantity_requested numeric NOT NULL,
  quantity_delivered numeric,
  created_at         timestamptz NOT NULL DEFAULT now()
);

-- ── Tabla: notifications ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type       text NOT NULL,
  message    text NOT NULL,
  item_id    uuid REFERENCES items(id) ON DELETE SET NULL,
  request_id uuid REFERENCES requests(id) ON DELETE SET NULL,
  is_read    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ── Trigger: updated_at en items ─────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS items_updated_at ON items;
CREATE TRIGGER items_updated_at
  BEFORE UPDATE ON items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS requests_updated_at ON requests;
CREATE TRIGGER requests_updated_at
  BEFORE UPDATE ON requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Función: get_user_role ────────────────────────────────────
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS text AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- ── RLS ──────────────────────────────────────────────────────
ALTER TABLE profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE chemical_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE glassware_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations     ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers     ENABLE ROW LEVEL SECURITY;
ALTER TABLE kardex        ENABLE ROW LEVEL SECURITY;
ALTER TABLE requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "usuarios_ver_perfil_propio" ON profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "service_role_profiles" ON profiles FOR ALL USING (true) WITH CHECK (true);

-- items (todos los autenticados pueden leer)
CREATE POLICY "auth_read_items" ON items FOR SELECT TO authenticated USING (true);
CREATE POLICY "enc_aux_write_items" ON items FOR ALL USING (get_user_role() IN ('encargado','auxiliar'));

-- chemical / equipment / glassware details
CREATE POLICY "auth_read_chemical" ON chemical_details FOR SELECT TO authenticated USING (true);
CREATE POLICY "enc_aux_write_chemical" ON chemical_details FOR ALL USING (get_user_role() IN ('encargado','auxiliar'));
CREATE POLICY "auth_read_equipment" ON equipment_details FOR SELECT TO authenticated USING (true);
CREATE POLICY "enc_aux_write_equipment" ON equipment_details FOR ALL USING (get_user_role() IN ('encargado','auxiliar'));
CREATE POLICY "auth_read_glassware" ON glassware_details FOR SELECT TO authenticated USING (true);
CREATE POLICY "enc_aux_write_glassware" ON glassware_details FOR ALL USING (get_user_role() IN ('encargado','auxiliar'));

-- locations y suppliers
CREATE POLICY "auth_read_locations" ON locations FOR SELECT TO authenticated USING (true);
CREATE POLICY "enc_write_locations" ON locations FOR ALL USING (get_user_role() IN ('encargado','auxiliar'));
CREATE POLICY "auth_read_suppliers" ON suppliers FOR SELECT TO authenticated USING (true);
CREATE POLICY "enc_write_suppliers" ON suppliers FOR ALL USING (get_user_role() = 'encargado');

-- kardex
CREATE POLICY "enc_aux_read_kardex" ON kardex FOR SELECT USING (get_user_role() IN ('encargado','auxiliar'));
CREATE POLICY "enc_aux_write_kardex" ON kardex FOR INSERT WITH CHECK (get_user_role() IN ('encargado','auxiliar'));

-- requests
CREATE POLICY "ver_solicitudes" ON requests FOR SELECT
  USING (auth.uid() = teacher_id OR get_user_role() IN ('encargado','auxiliar'));
CREATE POLICY "profesor_crear_solicitud" ON requests FOR INSERT
  WITH CHECK (auth.uid() = teacher_id AND get_user_role() = 'profesor');
CREATE POLICY "actualizar_solicitud" ON requests FOR UPDATE
  USING (auth.uid() = teacher_id OR get_user_role() IN ('encargado','auxiliar'));

-- request_items
CREATE POLICY "ver_request_items" ON request_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM requests r WHERE r.id = request_id
    AND (r.teacher_id = auth.uid() OR get_user_role() IN ('encargado','auxiliar'))
  ));
CREATE POLICY "write_request_items" ON request_items FOR ALL
  USING (get_user_role() IN ('encargado','auxiliar','profesor'));

-- notifications
CREATE POLICY "ver_propias_notif" ON notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "marcar_leida_notif" ON notifications FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "service_write_notif" ON notifications FOR INSERT WITH CHECK (true);

-- ── Storage buckets ──────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public) VALUES ('item-images', 'item-images', true) ON CONFLICT DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('practice-guides', 'practice-guides', true) ON CONFLICT DO NOTHING;

CREATE POLICY "auth_upload_item_images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'item-images');
CREATE POLICY "public_read_item_images" ON storage.objects FOR SELECT TO public USING (bucket_id = 'item-images');
CREATE POLICY "auth_delete_item_images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'item-images');

CREATE POLICY "auth_upload_practice_guides" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'practice-guides');
CREATE POLICY "public_read_practice_guides" ON storage.objects FOR SELECT TO public USING (bucket_id = 'practice-guides');
CREATE POLICY "auth_delete_practice_guides" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'practice-guides');
