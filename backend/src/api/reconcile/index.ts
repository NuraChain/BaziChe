/** Reconcile: the books held against the chain, and the disagreements between them. The module's public surface. */
import { Discrepancy } from './entities/discrepancy.entity.ts';

export * from './reconcile.contract.ts';
export {
    type Audit,
    AUDIT_PAGE,
    type AuditAsk,
    audited,
    type Auditor,
    type Finding,
    nothing,
    RECENT,
    type Words
} from './reconcile.audit.ts';
export { createSampler, poolOf, type Sampling } from './reconcile.sample.ts';
export { createReconciler, type ReconcileHooks, type ReconcileSweep } from './reconcile.service.ts';
export {
    claimVerdict,
    type DonationAfter,
    donationVerdict,
    escrowVerdict,
    type Given,
    type MarketAfter,
    marketVerdict,
    type OrderAfter,
    orderVerdict,
    type PositionAfter,
    positionVerdict,
    type Sold,
    type Verdict
} from './reconcile.verdicts.ts';
export { Discrepancy };

/** The module's entities, for the data source. */
export const RECONCILE_ENTITIES = [Discrepancy];
