-- 015_production_workflow_upgrades.sql
-- Idempotent migration to fix customer/admin role isolation, order/shipment lifecycle,
-- company card modes & quotas, RLS policies, and analytics tracking for employee cards.

-- 1. Fix users defaults and account_type constraint
ALTER TABLE public.users ALTER COLUMN is_admin SET DEFAULT false;
ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'user';

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_account_type_check;
ALTER TABLE public.users
  ADD CONSTRAINT users_account_type_check
  CHECK (account_type IN ('individual', 'company', 'hotel'));

-- Ensure existing customer accounts (company / hotel) are NOT mistakenly marked as platform admins
UPDATE public.users
SET role = 'user', is_admin = false
WHERE account_type IN ('company', 'hotel')
  AND role = 'admin';

-- Ensure super_admin accounts also have is_admin = true for legacy RLS compatibility
UPDATE public.users
SET is_admin = true
WHERE role = 'super_admin' AND is_admin = false;

-- 2. Fix handle_new_user() trigger so customer signups always start as role = 'user', is_admin = false
CREATE OR REPLACE FUNCTION public.generate_unique_tap_id()
RETURNS TEXT AS $$
DECLARE
  new_id TEXT;
  id_exists BOOLEAN;
BEGIN
  LOOP
    new_id := 'tap_' || upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 8));
    SELECT EXISTS(
      SELECT 1 FROM public.users WHERE unique_id = new_id
      UNION ALL
      SELECT 1 FROM public.employees WHERE unique_id = new_id
    ) INTO id_exists;
    EXIT WHEN NOT id_exists;
  END LOOP;
  RETURN new_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_type TEXT;
  v_role TEXT;
BEGIN
  v_account_type := COALESCE(NULLIF(trim(new.raw_user_meta_data->>'account_type'), ''), 'individual');
  IF v_account_type NOT IN ('individual', 'company', 'hotel') THEN
    v_account_type := 'individual';
  END IF;

  -- Only allow super_admin via explicit server admin provisioning; customers are always 'user'
  v_role := CASE
    WHEN new.raw_user_meta_data->>'role' = 'super_admin' THEN 'super_admin'
    ELSE 'user'
  END;

  INSERT INTO public.users (
    id,
    unique_id,
    full_name,
    email,
    company,
    phone,
    account_type,
    role,
    is_admin,
    is_active
  )
  VALUES (
    new.id,
    generate_unique_tap_id(),
    COALESCE(NULLIF(trim(new.raw_user_meta_data->>'full_name'), ''), 'User'),
    new.email,
    NULLIF(trim(new.raw_user_meta_data->>'company'), ''),
    NULLIF(trim(new.raw_user_meta_data->>'phone'), ''),
    v_account_type,
    v_role,
    (v_role = 'super_admin'),
    true
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$$;

-- 3. Upgrade orders table for full fulfillment & shipment lifecycle
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_type_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_order_type_check
  CHECK (order_type IN ('individual', 'company', 'hotel'));

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN (
    'pending',
    'invitation_sent',
    'contacted',
    'paid',
    'configuring',
    'ready_to_print',
    'printing',
    'shipped',
    'delivered',
    'completed',
    'cancelled'
  ));

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS card_mode TEXT DEFAULT 'individual' CHECK (card_mode IN ('shared', 'individual'));
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS carrier TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipping_address TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);

-- Fix orders RLS policies so platform staff (role IN ('admin','super_admin')) can manage all orders
-- and customers can view their own orders
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
CREATE POLICY "Admins can view all orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'super_admin')
      AND users.account_type NOT IN ('company', 'hotel')
    )
  );

DROP POLICY IF EXISTS "Admins can update orders" ON public.orders;
CREATE POLICY "Admins can update orders"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'super_admin')
      AND users.account_type NOT IN ('company', 'hotel')
    )
  );

DROP POLICY IF EXISTS "Users can view own orders" ON public.orders;
CREATE POLICY "Users can view own orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR lower(email) = lower(COALESCE(auth.jwt()->>'email', ''))
  );

-- 4. Upgrade invitations constraints & RLS
ALTER TABLE public.invitations DROP CONSTRAINT IF EXISTS invitations_account_type_check;
ALTER TABLE public.invitations
  ADD CONSTRAINT invitations_account_type_check
  CHECK (account_type IN ('individual', 'company', 'hotel'));

DROP POLICY IF EXISTS "Admins can view all invitations" ON public.invitations;
CREATE POLICY "Admins can view all invitations"
  ON public.invitations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'super_admin')
      AND users.account_type NOT IN ('company', 'hotel')
    )
  );

DROP POLICY IF EXISTS "Admins can create invitations" ON public.invitations;
CREATE POLICY "Admins can create invitations"
  ON public.invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'super_admin')
      AND users.account_type NOT IN ('company', 'hotel')
    )
  );

DROP POLICY IF EXISTS "Admins can update invitations" ON public.invitations;
CREATE POLICY "Admins can update invitations"
  ON public.invitations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'super_admin')
      AND users.account_type NOT IN ('company', 'hotel')
    )
  );

-- 5. Upgrade companies table & RLS (fixes missing INSERT policy!)
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS card_mode TEXT NOT NULL DEFAULT 'individual' CHECK (card_mode IN ('shared', 'individual'));
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS card_limit INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS configuration_submitted BOOLEAN NOT NULL DEFAULT false;

DROP POLICY IF EXISTS "Company admin can insert their company" ON public.companies;
CREATE POLICY "Company admin can insert their company"
  ON public.companies FOR INSERT
  TO authenticated
  WITH CHECK (admin_user_id = auth.uid());

DROP POLICY IF EXISTS "Admins can view all companies" ON public.companies;
CREATE POLICY "Admins can view all companies"
  ON public.companies FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'super_admin')
      AND users.account_type NOT IN ('company', 'hotel')
    )
  );

-- 6. Allow analytics & profile_views tracking for employee cards too, plus per-person card quantities
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS card_quantity INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.analytics ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.analytics ADD COLUMN IF NOT EXISTS employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_analytics_employee_id ON public.analytics(employee_id);

ALTER TABLE public.profile_views ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.profile_views ADD COLUMN IF NOT EXISTS employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_profile_views_employee_id ON public.profile_views(employee_id);

-- 7. Backfill missing company records for any existing company users
INSERT INTO public.companies (name, admin_user_id, email, is_active, card_limit)
SELECT
  COALESCE(NULLIF(trim(u.company), ''), u.full_name || ' Organization'),
  u.id,
  u.email,
  true,
  COALESCE((
    SELECT o.number_of_cards
    FROM public.orders o
    WHERE lower(o.email) = lower(u.email) AND o.order_type = 'company'
    ORDER BY o.created_at DESC
    LIMIT 1
  ), 5)
FROM public.users u
WHERE u.account_type = 'company'
  AND NOT EXISTS (
    SELECT 1 FROM public.companies c WHERE c.admin_user_id = u.id
  );

-- 8. Sync orders that already have invitations generated but were stuck in 'pending'
UPDATE public.orders o
SET status = CASE
  WHEN EXISTS (SELECT 1 FROM public.invitations i WHERE i.order_id = o.id AND i.used = true) THEN 'configuring'
  ELSE 'invitation_sent'
END
WHERE o.status = 'pending'
  AND EXISTS (SELECT 1 FROM public.invitations i WHERE i.order_id = o.id);
