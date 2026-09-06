// ScalarInfluenceTarget — the deliberately small Influence V0 mechanism.
//
// It knows only a current scalar base and identifiable scalar contributions.
// It does not know what the scalar means, what range is valid for a domain,
// how a contribution changes over time, or where any value is authored.
// Callers pass the CURRENT base on every resolve; no old value is captured for
// restoration. The owning domain creates/updates/removes contributions and
// applies its own final constraints after generic additive resolution.

export class ScalarInfluenceTarget {
    constructor({ id = null } = {}) {
        this.id = id;
        this._contributions = new Map();
        this._resolutionCount = 0;
        this._rejectedContributionCount = 0;
    }

    /** Add or replace one runtime contribution by unambiguous identity. */
    setContribution(id, value, metadata = null) {
        if (typeof id !== 'string' || id.length === 0 || !Number.isFinite(value)) {
            this._rejectedContributionCount++;
            return false;
        }
        this._contributions.set(id, {
            id,
            value,
            metadata: metadata && typeof metadata === 'object' ? { ...metadata } : null,
        });
        return true;
    }

    removeContribution(id) {
        return this._contributions.delete(id);
    }

    clear() {
        this._contributions.clear();
    }

    /**
     * Deterministic additive resolution. Sorting by identity makes the
     * floating-point operation order stable regardless of insertion order.
     * Domain normalization/clamping intentionally happens after this call.
     */
    resolve(authoredBase) {
        this._resolutionCount++;
        const baseValid = Number.isFinite(authoredBase);
        const base = baseValid ? authoredBase : 0;
        const contributions = [...this._contributions.values()]
            .sort((a, b) => a.id.localeCompare(b.id))
            .map((entry) => ({ ...entry, metadata: entry.metadata ? { ...entry.metadata } : null }));
        const contributionTotal = contributions.reduce((sum, entry) => sum + entry.value, 0);
        return {
            targetId: this.id,
            authoredBase: base,
            baseValid,
            contributions,
            contributionTotal,
            genericResolvedValue: base + contributionTotal,
        };
    }

    inspect(authoredBase, domainValue = null) {
        const resolved = this.resolve(authoredBase);
        return {
            ...resolved,
            domainValue: Number.isFinite(domainValue) ? domainValue : resolved.genericResolvedValue,
        };
    }

    getMetrics() {
        return {
            targetId: this.id,
            activeContributionCount: this._contributions.size,
            resolutionCount: this._resolutionCount,
            rejectedContributionCount: this._rejectedContributionCount,
        };
    }
}
