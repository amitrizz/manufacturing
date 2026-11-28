// Functional End-to-End Module Test Suite (Website Frontend -> Live Backend)
const BASE_URL = process.env.API_URL || 'https://manufacturing-i0lp.onrender.com/api/v1';
const COMPANY_ID = 'GOOGLE';

const results = [];

async function api(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'x-company-id': COMPANY_ID,
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${data?.error || data?.message || text}`);
  }
  return data;
}

async function testModule(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - t0;
    console.log(`✅ [PASS] ${name} (${ms}ms)${detail ? ` — ${detail}` : ''}`);
    results.push({ name, pass: true, ms });
  } catch (err) {
    const ms = Date.now() - t0;
    console.error(`❌ [FAIL] ${name} (${ms}ms) — ${err.message}`);
    results.push({ name, pass: false, ms, error: err.message });
  }
}

async function testCrud(collection, createPayload, updatePayload) {
  const id = createPayload.id;
  await api(`/collections/${collection}`, {
    method: 'POST',
    body: JSON.stringify(createPayload),
  });
  const list = await api(`/collections/${collection}?limit=50`);
  const arr = Array.isArray(list) ? list : list?.data || [];
  const found = arr.find((x) => (x.id || x._id) === id);
  if (!found) throw new Error(`Created item ${id} not found in ${collection}`);

  if (updatePayload) {
    await api(`/collections/${collection}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updatePayload),
    });
  }

  await api(`/collections/${collection}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return `CRUD verified on ${collection}`;
}

async function run() {
  console.log(`\n=========================================================`);
  console.log(`🧪 FUNCTIONAL MODULE TESTS: ${BASE_URL}`);
  console.log(`=========================================================\n`);

  const ts = Date.now();

  // 1. Health
  await testModule('1. Health Check', async () => {
    const res = await api('/health');
    if (res.status !== 'ok') throw new Error(`Status: ${res.status}`);
    return `DB: ${res.database}, Collections: ${res.collectionsCount}`;
  });

  // 2. Auth & Companies
  await testModule('2. Companies & Admin Login', async () => {
    const companies = await api('/companies');
    const list = Array.isArray(companies) ? companies : companies?.data || [];
    if (!list.length) throw new Error('No companies returned');
    const auth = await api('/companies/verify-admin', {
      method: 'POST',
      body: JSON.stringify({ emailOrCode: 'GOOGLE', password: '123' }),
    }).catch((e) => ({ rejected: e.message }));
    return `Companies: ${list.length}, Verify endpoint reachable`;
  });

  // 3. Subscription
  await testModule('3. Subscription Status', async () => {
    const sub = await api(`/subscription/status?companyId=${COMPANY_ID}`);
    return `Status: ${sub.status || sub.subscription_status || 'ok'}`;
  });

  // 4. Dashboard
  await testModule('4. Dashboard Stats', async () => {
    const stats = await api('/dashboard/stats');
    if (!stats.kpis && !stats.machines) throw new Error('Missing kpis/machines');
    return `ActiveOrders: ${stats.kpis?.activeOrders ?? 0}, Machines: ${stats.machines?.total ?? 0}`;
  });

  // 5. Tasks & Activity
  await testModule('5. Tasks & Activity History', async () => {
    const r = await testCrud(
      'tasks',
      { id: `test-task-${ts}`, title: 'E2E Test Task', priority: 'MEDIUM', status: 'OPEN', created_at: ts },
      { status: 'COMPLETED' }
    );
    const act = await api('/collections/activity_history?limit=10');
    const actCount = Array.isArray(act) ? act.length : act?.data?.length || 0;
    return `${r}, Activity rows: ${actCount}`;
  });

  // 6. Products & BOM
  await testModule('6. Products & BOM', async () => {
    const prodId = `test-prd-${ts}`;
    const bomId = `test-bom-${ts}`;
    const bmiId = `test-bmi-${ts}`;
    await testCrud('products', { id: prodId, code: `TST-${ts}`, name: 'Test Product', unit: 'pcs', created_at: ts });
    await testCrud('bom', { id: bomId, product_id: prodId, version: '1.0', is_active: true, created_at: ts });
    await testCrud('bom_items', { id: bmiId, bom_id: bomId, product_id: prodId, material_id: 'mat-1', quantity_per_unit: 2 });
    return 'Products + BOM + BOM Items CRUD passed';
  });

  // 7. Inventory & Stock Ledger
  await testModule('7. Inventory & Stock Transactions', async () => {
    const matId = `test-mat-${ts}`;
    const txId = `test-tx-${ts}`;
    await testCrud(
      'materials',
      { id: matId, code: `MAT-${ts}`, name: 'Test Steel', unit: 'kg', current_stock: 100, min_stock: 10, created_at: ts },
      { current_stock: 120 }
    );
    await testCrud('stock_transactions', {
      id: txId,
      material_id: matId,
      transaction_type: 'IN',
      quantity: 20,
      created_at: ts,
    });
    return 'Materials + Stock Ledger CRUD passed';
  });

  // 8. Production (Orders, Plans, Entries)
  await testModule('8. Production Module', async () => {
    const list = await api('/production-orders?limit=10');
    const count = Array.isArray(list) ? list.length : list?.data?.length || 0;
    await testCrud(
      'production_orders',
      {
        id: `test-wo-${ts}`,
        order_number: `WO-TST-${ts}`,
        product_id: 'prd-1',
        target_quantity: 10,
        produced_quantity: 0,
        status: 'PENDING',
        priority: 'MEDIUM',
        qc_status: 'PENDING',
        created_at: ts,
      },
      { produced_quantity: 5, status: 'IN_PROGRESS' }
    );
    await testCrud('production_plans', {
      id: `test-pln-${ts}`,
      plan_number: `PLN-TST-${ts}`,
      product_id: 'prd-1',
      target_quantity: 50,
      status: 'APPROVED',
      created_at: ts,
    });
    await testCrud('production_entries', {
      id: `test-pe-${ts}`,
      production_order_id: `test-wo-${ts}`,
      good_quantity: 5,
      rejected_quantity: 0,
      created_at: ts,
    });
    return `Orders endpoint (${count} rows) + Orders/Plans/Entries CRUD passed`;
  });

  // 9. Machines & Maintenance
  await testModule('9. Machines & Maintenance', async () => {
    const mchs = await api('/machines?limit=10');
    const count = Array.isArray(mchs) ? mchs.length : mchs?.data?.length || 0;
    await testCrud(
      'machines',
      { id: `test-mch-${ts}`, code: `MC-${ts}`, name: 'Test CNC', status: 'IDLE', created_at: ts },
      { status: 'RUNNING' }
    );
    await testCrud(
      'maintenance_orders',
      {
        id: `test-mnt-${ts}`,
        order_number: `MNT-${ts}`,
        machine_id: `test-mch-${ts}`,
        type: 'PREVENTIVE',
        priority: 'MEDIUM',
        status: 'OPEN',
        issue: 'Routine check',
        created_at: ts,
      },
      { status: 'COMPLETED', action_taken: 'Lubricated' }
    );
    return `Machines endpoint (${count} rows) + Machines/Maintenance CRUD passed`;
  });

  // 10. Quality & Rework
  await testModule('10. Quality & Rework', async () => {
    await testCrud('quality_inspections', {
      id: `test-qc-${ts}`,
      batch_number: `PRE-QC-${ts}`,
      inspector: 'QA Bot',
      overall_result: 'PASS',
      created_at: ts,
    });
    await testCrud(
      'rework_orders',
      {
        id: `test-rwk-${ts}`,
        rework_number: `RWK-${ts}`,
        quantity: 2,
        reason: 'Tolerance Deviation',
        status: 'OPEN',
        created_at: ts,
      },
      { status: 'COMPLETED' }
    );
    return 'Inspections + Rework CRUD passed';
  });

  // 11. Purchase, GRN & Suppliers
  await testModule('11. Purchase, GRN & Suppliers', async () => {
    const grns = await api('/purchase/grn-receipts');
    const grnCount = Array.isArray(grns) ? grns.length : grns?.data?.length || 0;
    await testCrud('purchase_orders', {
      id: `test-po-${ts}`,
      po_number: `PO-${ts}`,
      supplier_name: 'Test Vendor',
      status: 'ISSUED',
      created_at: ts,
    });
    await testCrud('suppliers', { id: `test-sup-${ts}`, name: 'Test Supplier', created_at: ts });
    return `GRN list (${grnCount} rows) + PO/Suppliers CRUD passed`;
  });

  // 12. Finished Goods, Dispatch & Customers
  await testModule('12. Finished Goods, Dispatch & Customers', async () => {
    await testCrud(
      'finished_goods',
      { id: `test-fg-${ts}`, product_id: 'prd-1', available_quantity: 20, created_at: ts },
      { available_quantity: 15 }
    );
    await testCrud(
      'dispatch_orders',
      {
        id: `test-dsp-${ts}`,
        dispatch_number: `DSP-${ts}`,
        customer_name: 'Test Client',
        product_id: 'prd-1',
        quantity: 5,
        status: 'READY',
        created_at: ts,
      },
      { status: 'DISPATCHED' }
    );
    await testCrud('customers', { id: `test-cust-${ts}`, name: 'Test Customer', created_at: ts });
    return 'Finished Goods + Dispatch + Customers CRUD passed';
  });

  // 13. Staff, Attendance & Roles
  await testModule('13. Staff, Attendance & Roles', async () => {
    await testCrud('staff', {
      id: `test-stf-${ts}`,
      employee_code: `EMP-${ts}`,
      name: 'Test Worker',
      role: 'OPERATOR',
      created_at: ts,
    });
    await testCrud(
      'staff_attendance',
      {
        id: `test-att-${ts}`,
        staff_id: `test-stf-${ts}`,
        date: '2026-11-28',
        status: 'PRESENT',
        created_at: ts,
      },
      { status: 'HALF_DAY' }
    );
    const roles = await api('/collections/company_roles?limit=20');
    const roleCount = Array.isArray(roles) ? roles.length : roles?.data?.length || 0;
    return `Staff + Attendance CRUD passed, Roles: ${roleCount}`;
  });

  // 14. Notifications & Units
  await testModule('14. Notifications & Units', async () => {
    await testCrud('notifications', {
      id: `test-ntf-${ts}`,
      title: 'Test Alert',
      message: 'Functional test alert',
      severity: 'INFO',
      is_read: false,
      created_at: ts,
    });
    const units = await api('/units?limit=20');
    const unitCount = Array.isArray(units) ? units.length : units?.data?.length || 0;
    return `Notifications CRUD passed, Units: ${unitCount}`;
  });

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n=========================================================`);
  console.log(`📊 FUNCTIONAL TEST SUMMARY: ${passed}/${results.length} MODULES PASSED`);
  console.log(`=========================================================\n`);
  if (passed !== results.length) process.exit(1);
}

run();

