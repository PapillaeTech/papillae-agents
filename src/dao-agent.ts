// src/dao-agent.ts — DAO treasury agent for contributor compensation
import { BaseAgent, PaymentRequest, AgentContext } from './base-agent';

export interface ProposalPayment {
    proposalId: string;
    recipientRef: string;
    recipientName: string;
    amountUSD: number;
    corridor: string;
    multisigApproved: boolean;
}

export class DAOAgent extends BaseAgent {
    private processedProposals: Set<string> = new Set();

    constructor(context: AgentContext) {
        super(context);
    }

    async parseIntent(intentText: string): Promise<PaymentRequest | null> {
        // DAO agents receive structured proposal data
        return null;
    }

    async processProposalPayment(proposal: ProposalPayment): Promise<{
        status: string;
        output?: number;
        error?: string;
        txHash?: string;
    }> {
        console.log(`[${this.agentName}] 📜 Processing proposal ${proposal.proposalId}`);

        // Check for duplicate
        if (this.processedProposals.has(proposal.proposalId)) {
            return { status: 'duplicate', error: 'Proposal already processed' };
        }

        // Require multisig approval for amounts above threshold
        const approvalThreshold = this.limits.requiresApprovalAbove;
        if (approvalThreshold !== null && proposal.amountUSD > approvalThreshold && !proposal.multisigApproved) {
            return {
                status: 'pending_approval',
                error: `Requires multisig approval: $${proposal.amountUSD} > $${approvalThreshold}`,
            };
        }

        try {
            const result = await this.executePayment({
                intentText: `DAO proposal ${proposal.proposalId}: Pay ${proposal.recipientName} $${proposal.amountUSD}`,
                amountUSD: proposal.amountUSD,
                corridor: proposal.corridor,
                recipientRef: proposal.recipientRef,
                priority: 'cost',
            });

            this.processedProposals.add(proposal.proposalId);

            if (result.status === 'settled') {
                return {
                    status: 'settled',
                    output: result.actualOutput,
                    txHash: result.txHashes[result.txHashes.length - 1],
                };
            } else {
                return { status: 'failed', error: result.failureReason };
            }
        } catch (err: any) {
            return { status: 'error', error: err.message };
        }
    }

    async handleMessage(message: string): Promise<string> {
        return `DAO agent ${this.agentName} processes structured proposals. Use processProposalPayment() instead.`;
    }
}
