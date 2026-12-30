import type { OpsBootstrapData } from '../types';
import { formatNowWib } from '../utils/format';

/**
 * Isolated offline development dataset (DATA DEMO).
 * Used ONLY when `google.script.run` is absent (local Vite dev / static preview).
 * Never loaded inside production Google Apps Script runtime.
 */
export function createDemoBootstrapData(role: 'admin' | 'viewer' = 'admin'): OpsBootstrapData {
  return {
    user: {
      email: role === 'admin' ? 'owner@worksense.demo' : 'viewer@worksense.demo',
      role,
      isPrimaryAdmin: role === 'admin',
      permissions: role === 'admin' ? ['*'] : ['read:*']
    },
    spreadsheetId: 'DEMO_SPREADSHEET_ID',
    spreadsheetName: 'AGY_OPS_CENTER_V2',
    isDemoData: true,
    syncedAtWib: formatNowWib(),
    queue: [
      {
        queue_id: 'TEST-CLOUD-001',
        created_at_wib: '2026-12-27 09:15',
        project_name: '[SAMPLE] Update Komponen Hero Portfolio',
        owner_pod: 'F05-FORGE',
        target_builder: 'Portfolio_Web',
        exec_target: 'CLOUD_F01',
        status: 'DROPPED',
        est_minutes: 0,
        retry_count: 0,
        staging_url: 'https://github.com/iamikhsank',
        spec_path: '03_ACTIVE_PROJECTS/TEST-CLOUD-001/SYNC_HANDOFF.md',
        notes: 'DATA DEMO: Contoh item cloud yang sudah diarsipkan.',
        updated_at_wib: '2026-12-27 09:15',
        updated_by: 'F05-FORGE'
      },
      {
        queue_id: 'TEST-LOCAL-001',
        created_at_wib: '2026-12-27 09:15',
        project_name: '[SAMPLE] Deck Promosi Jasa BI Fastwork',
        owner_pod: 'F03-SIGNAL',
        target_builder: 'PitchDeck_Builder',
        exec_target: 'LOCAL_WIN',
        status: 'READY_LOCAL',
        est_minutes: 10,
        retry_count: 0,
        staging_url: '-',
        spec_path: '02_BUILDER_QUEUE/queue_pitchdeck/sample_deck.json',
        notes: 'DATA DEMO: Contoh item pywin32 yang memicu notifikasi Local Build Window.',
        updated_at_wib: '2026-12-27 09:15',
        updated_by: 'F03-SIGNAL'
      },
      {
        queue_id: 'PRJ-20261227-01',
        created_at_wib: '2026-12-27 15:15',
        project_name: 'WorkSense Command Monitoring Web App',
        owner_pod: 'F05-FORGE',
        target_builder: 'AppsScript_Builder',
        exec_target: 'CLOUD_F01',
        status: 'QA_PASSED',
        est_minutes: 45,
        retry_count: 0,
        staging_url: 'https://script.google.com/macros/s/DEMO_DEPLOYMENT_ID/dev',
        spec_path: '03_ACTIVE_PROJECTS/PRJ-20261227-01/SYNC_HANDOFF.md',
        notes: 'DATA DEMO: WorkSense Command V4 dengan Signals Radar, Owner Directives, dan kontrol penuh.',
        updated_at_wib: '2026-12-29 22:17',
        updated_by: 'F01-COMMAND.AGY'
      }
    ],
    roster: [
      {
        pod_id: 'F01-COMMAND',
        email: 'f01-command@worksense.demo',
        tier: 'Pro + Local Win',
        web_role: 'Weekly Executive Synthesizer (Sun) + Daily Executive Digest & Stale-Queue Watchdog',
        agy_role: 'Production Cloud Gate (GitHub PR, clasp push, Sheets API v4) + Local Windows Gate',
        schedule_web_wib: 'Sun 19:45 & Daily 22:15',
        schedule_agy_wib: 'Daily 16:00 & 21:00',
        v1_avoid_slots: '06:30, 12:00, 20:30',
        status: 'ACTIVE'
      },
      {
        pod_id: 'F02-SCOUT',
        email: 'f02-scout@worksense.demo',
        tier: 'Pro',
        web_role: 'Market, Lynk.id & Shopee Product Scout (09:15) + Fastwork Keyword & Competitor Intel (13:45)',
        agy_role: 'GSheet & Excel Template JSON Spec Compiler',
        schedule_web_wib: 'Daily 09:15 & 13:45',
        schedule_agy_wib: 'Daily 13:00',
        v1_avoid_slots: '07:00, 15:00, 16:30',
        status: 'ACTIVE'
      },
      {
        pod_id: 'F03-SIGNAL',
        email: 'f03-signal@worksense.demo',
        tier: 'Pro',
        web_role: 'LinkedIn Reader & Medium Hype Radar (07:15) + LinkedIn Carousel Format & Hook Scout (16:15)',
        agy_role: 'PitchDeck & GSlides Copywriter + Char-Limit Linter',
        schedule_web_wib: 'Daily 07:15 & 16:15',
        schedule_agy_wib: 'Daily 14:00',
        v1_avoid_slots: '08:00, 10:30, 19:00',
        status: 'ACTIVE'
      },
      {
        pod_id: 'F04-QUANT',
        email: 'f04-quant@worksense.demo',
        tier: 'Pro',
        web_role: 'Showcase Dataset & PitchDeck Handoff Scout (10:15) + Industry KPI Benchmark Scout (15:30)',
        agy_role: 'Python Data Cleaning, Synthetic Data & PBI/DAX Spec',
        schedule_web_wib: 'Daily 10:15 & 15:30',
        schedule_agy_wib: 'Daily 17:00',
        v1_avoid_slots: '09:00, 18:30, 21:00',
        status: 'ACTIVE'
      },
      {
        pod_id: 'F05-FORGE',
        email: 'f05-forge@worksense.demo',
        tier: 'Pro',
        web_role: 'Dashboard UI/UX Scout + Fullstack Code Worker (React 19/Vite/Tremor Raw/GAS + npm build)',
        agy_role: 'PAUSED (Standby non-npm; build Web App dipindah ke F05-FORGE.WEB untuk akses npm & Neon)',
        schedule_web_wib: 'Daily 08:15 (Scout) & 15:00 (Builder)',
        schedule_agy_wib: 'PAUSED',
        v1_avoid_slots: '00:00, 11:00, 23:00',
        status: 'ACTIVE'
      },
      {
        pod_id: 'F06-ARCHITECT',
        email: 'f06-architect@worksense.demo',
        tier: 'Pro',
        web_role: 'Morning Gatekeeper 2-Track Quota & Builder Rotation (11:15) + Afternoon Triage & Backlog Grooming (17:30)',
        agy_role: 'Project Planner (00_brief.md & Schema Contract)',
        schedule_web_wib: 'Daily 11:15 & 17:30',
        schedule_agy_wib: 'Daily 12:00',
        v1_avoid_slots: '14:00, 17:00, 22:00',
        status: 'ACTIVE'
      },
      {
        pod_id: 'F07-SENTINEL',
        email: 'f07-sentinel@worksense.demo',
        tier: 'Pro + GPT WS (30d)',
        web_role: 'Multi-Builder Visual & Functional QA Audit Jalur A-F (18:30) + Night QA Sweep (21:45)',
        agy_role: 'Automated JSON/Schema Linter & Regression Runner',
        schedule_web_wib: 'Daily 18:30 & 21:45',
        schedule_agy_wib: 'Daily 18:00',
        v1_avoid_slots: 'NONE (100% Clean)',
        status: 'ACTIVE'
      }
    ],
    qaLogs: [
      {
        qa_id: 'QA-20261227-04',
        checked_at_wib: '2026-12-27 21:05',
        queue_id: 'PRJ-20261227-01',
        auditor_engine: 'F07-SENTINEL.WEB',
        verdict: 'QA_PASSED',
        feature_score: 100,
        visual_issues_count: 0,
        bug_report_path: '03_ACTIVE_PROJECTS/PRJ-20261227-01/QA_BUG_REPORT.md',
        summary: 'DATA DEMO: Audit Jalur A lulus penuh dengan 0 P0, 0 P1, dan Delivery Gate PASS.'
      },
      {
        qa_id: 'QA-20261227-02',
        checked_at_wib: '2026-12-27 19:33',
        queue_id: 'PRJ-20261227-01',
        auditor_engine: 'F07-SENTINEL.WEB',
        verdict: 'QA_FAILED',
        feature_score: 88,
        visual_issues_count: 4,
        bug_report_path: '03_ACTIVE_PROJECTS/PRJ-20261227-01/QA_BUG_REPORT.md',
        summary: 'DATA DEMO: Iterasi awal sebelum perbaikan kontras WCAG AA dan tap target mobile.'
      },
      {
        qa_id: 'QA-WARMUP-001',
        checked_at_wib: '2026-12-27 12:12',
        queue_id: 'TEST-CLOUD-001',
        auditor_engine: 'F07-SENTINEL.WEB',
        verdict: 'QA_PASSED',
        feature_score: 100,
        visual_issues_count: 0,
        bug_report_path: '03_ACTIVE_PROJECTS/00_WARMUP_F07-SENTINEL.md',
        summary: 'Permission warm-up smoke test berhasil.'
      }
    ],
    systemAlerts: [
      {
        alert_id: 'ALT-20261228-01',
        created_at_wib: '2026-12-28 08:20',
        pod_id: 'F05-FORGE',
        alert_type: 'SYNC_LATENCY',
        severity: 'MEDIUM',
        status: 'RESOLVED',
        detail: 'DATA DEMO: Cache server dipersingkat menjadi 10 detik untuk pembaruan status cepat.',
        resolved_at_wib: '2026-12-28 08:35'
      }
    ],
    signals: [
      {
        signal_id: 'SIG-20261228-05',
        created_at_wib: '2026-12-28 10:15',
        source_pod: 'F04-QUANT',
        category: 'DATASET',
        title: 'Dataset Transaksi Retail UMKM Indonesia 2026 (Multi-Channel)',
        priority_score: 'HIGH',
        status: 'NEW',
        file_url: 'https://docs.google.com/document/d/example-dataset-05',
        key_insight: 'DATA DEMO: Siap dipakai untuk template PBI/GSheet Dashboard Margin & Cashflow UMKM.',
        dataset_url: 'https://www.kaggle.com/datasets'
      },
      {
        signal_id: 'SIG-20261228-03',
        created_at_wib: '2026-12-28 09:15',
        source_pod: 'F02-SCOUT',
        category: 'COMPETITOR',
        title: 'Lonjakan Permintaan Template Keuangan & Inventory di Fastwork dan Lynk.id',
        priority_score: 'HIGH',
        status: 'NEW',
        file_url: 'https://docs.google.com/document/d/example-competitor-03',
        key_insight: 'DATA DEMO: Rata-rata paket jasa dashboard UMKM dibanderol Rp350rb - Rp1.2jt dengan bundling GSheet + Looker.',
        dataset_url: '-'
      },
      {
        signal_id: 'SIG-20261228-02',
        created_at_wib: '2026-12-28 08:15',
        source_pod: 'F05-FORGE',
        category: 'UI_REF',
        title: 'Pola Tremor Raw + Arc UI untuk Executive Command Center',
        priority_score: 'MEDIUM',
        status: 'REVIEWED',
        file_url: 'https://docs.google.com/document/d/example-uiref-02',
        key_insight: 'DATA DEMO: Kombinasi KPI card tabular-nums, sticky topbar, dan detail drawer meningkatkan scan speed 40%.',
        dataset_url: '-'
      },
      {
        signal_id: 'SIG-20261228-01',
        created_at_wib: '2026-12-28 07:15',
        source_pod: 'F03-SIGNAL',
        category: 'CONTENT',
        title: 'Tren Konten LinkedIn: Autonomous AI Ops untuk Freelancer Data',
        priority_score: 'HIGH',
        status: 'NEW',
        file_url: 'https://docs.google.com/document/d/example-content-01',
        key_insight: 'DATA DEMO: Postingan studi kasus workflow multi-agent mendapat engagement 3x lebih tinggi dibanding tutorial umum.',
        dataset_url: '-'
      }
    ],
    ownerNotes: [
      {
        note_id: 'NOTE-20261228-01',
        created_at_wib: '2026-12-28 11:20',
        target_pod: 'F05-FORGE',
        related_item_id: 'PRJ-20261227-01',
        priority: 'HIGH',
        note_text: 'DATA DEMO: Pastikan seluruh 14 poin Change Request V3 terpasang rapi sebelum handoff ke F01.',
        status: 'PENDING_REVIEW',
        reviewed_by: '-',
        reviewed_at_wib: '-'
      }
    ]
  };
}
