import { NearbyDirectoryFinder, NearbyOrganization } from '../repositories/directory';
import { AnimalCategory } from '../schemas/report';

export type ReportStatus = 'submitted' | 'under_review' | 'assigned' | 'resolved' | 'closed';
export type AssignmentState = 'offered' | 'accepted' | 'declined' | 'expired';

export class CaseTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CaseTransitionError';
  }
}

const ALLOWED_STATUS_TRANSITIONS: Record<ReportStatus, readonly ReportStatus[]> = {
  submitted: ['under_review', 'assigned', 'closed'],
  under_review: ['assigned', 'closed'],
  assigned: ['resolved', 'closed'],
  resolved: ['closed'],
  closed: [],
};

/**
 * Validates and performs a case status transition. Throws CaseTransitionError on illegal moves.
 */
export function transitionCaseStatus(
  currentStatus: ReportStatus,
  nextStatus: ReportStatus,
): ReportStatus {
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus];
  if (!allowed.includes(nextStatus)) {
    throw new CaseTransitionError(
      `Illegal case status transition from "${currentStatus}" to "${nextStatus}".`,
    );
  }
  return nextStatus;
}

export interface OfferResponseInput {
  caseStatus: ReportStatus;
  offerState: AssignmentState;
  organizationVerificationStatus: 'pending' | 'verified' | 'suspended';
  action: 'accept' | 'decline' | 'expire';
}

export interface OfferResponseResult {
  nextCaseStatus: ReportStatus;
  nextOfferState: AssignmentState;
  responderAccepted: boolean;
  eventType: 'offer_accepted' | 'offer_declined' | 'offer_expired';
}

/**
 * Pure state machine for responder offer responses.
 * Enforces: ONLY a verified organization explicitly accepting can mark a case 'assigned'.
 * Declined or expired offers NEVER imply help is on the way.
 */
export function transitionCaseOnOfferResponse(input: OfferResponseInput): OfferResponseResult {
  if (input.offerState !== 'offered') {
    throw new CaseTransitionError(
      `Cannot ${input.action} an offer in "${input.offerState}" state.`,
    );
  }

  if (input.action === 'accept') {
    if (input.organizationVerificationStatus !== 'verified') {
      throw new CaseTransitionError(
        'Only verified organizations may accept a rescue case.',
      );
    }

    const nextCaseStatus = transitionCaseStatus(input.caseStatus, 'assigned');
    return {
      nextCaseStatus,
      nextOfferState: 'accepted',
      responderAccepted: true,
      eventType: 'offer_accepted',
    };
  }

  if (input.caseStatus === 'assigned' || input.caseStatus === 'resolved' || input.caseStatus === 'closed') {
    throw new CaseTransitionError(
      `Cannot ${input.action} an offer after case is "${input.caseStatus}".`,
    );
  }

  return {
    nextCaseStatus: input.caseStatus,
    nextOfferState: input.action === 'decline' ? 'declined' : 'expired',
    responderAccepted: false,
    eventType: input.action === 'decline' ? 'offer_declined' : 'offer_expired',
  };
}

export interface EligibleOrgCandidate extends NearbyOrganization {
  verification_status?: 'pending' | 'verified' | 'suspended';
  service_radius_km?: number;
}

/**
 * Pure filter ensuring only verified, category-eligible, in-range organizations can be offered a case.
 */
export function filterEligibleOrganizations(
  reportCategory: AnimalCategory,
  candidates: EligibleOrgCandidate[],
): EligibleOrgCandidate[] {
  return candidates.filter((org) => {
    if (org.verification_status && org.verification_status !== 'verified') {
      return false;
    }
    if (!org.serves_categories.includes(reportCategory)) {
      return false;
    }
    if (
      reportCategory === 'wildlife' &&
      org.type !== 'wildlife_authority' &&
      org.type !== 'ngo'
    ) {
      return false;
    }
    if (typeof org.service_radius_km === 'number' && org.distance_km > org.service_radius_km) {
      return false;
    }
    return true;
  });
}

/**
 * Finds eligible verified organizations for a report using the directory finder.
 */
export async function findEligibleOrganizationsForReport(
  findNearby: NearbyDirectoryFinder,
  report: { latitude: number; longitude: number; category: AnimalCategory },
): Promise<NearbyOrganization[]> {
  const nearby = await findNearby({
    latitude: report.latitude,
    longitude: report.longitude,
    category: report.category,
    radius_km: 50,
    limit: 25,
  });

  return filterEligibleOrganizations(report.category, nearby);
}
