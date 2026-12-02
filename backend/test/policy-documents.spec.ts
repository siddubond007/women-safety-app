import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import {
  computePolicyContentHash,
  getPublishedPolicyDocuments,
  loadPolicyDocumentsWorkspace,
  publishPolicyDocument,
  restorePolicyDocumentVersionToDraft,
  savePolicyDocumentDraft,
} from "../src/admin-review/policy-documents.helper.js";

function createInMemoryPolicyPrisma() {
  const configRows = new Map<string, Record<string, any>>();
  const policyRows = new Map<string, Record<string, any>>();
  const auditEvents: Array<Record<string, any>> = [];

  const prisma = {
    platformConfigSetting: {
      findUnique: vi.fn(async ({ where }: { where: { configKey: string } }) => {
        return configRows.get(where.configKey) ?? null;
      }),
      upsert: vi.fn(
        async ({
          where,
          update,
          create,
        }: {
          where: { configKey: string };
          update: Record<string, any>;
          create: Record<string, any>;
        }) => {
          const existing = configRows.get(where.configKey);
          const nextRow = existing
            ? { ...existing, ...update, updatedAt: new Date() }
            : { ...create, updatedAt: new Date() };
          configRows.set(where.configKey, nextRow);
          return nextRow;
        },
      ),
    },
    policyDocumentVersion: {
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { documentType: string; status: string };
          data: { status: string };
        }) => {
          let count = 0;
          for (const [key, row] of policyRows.entries()) {
            if (row.documentType === where.documentType && row.status === where.status) {
              policyRows.set(key, { ...row, ...data });
              count += 1;
            }
          }
          return { count };
        },
      ),
      upsert: vi.fn(
        async ({
          where,
          update,
          create,
        }: {
          where: { documentType_version: { documentType: string; version: string } };
          update: Record<string, any>;
          create: Record<string, any>;
        }) => {
          const compositeKey = `${where.documentType_version.documentType}:${where.documentType_version.version}`;
          const existing = policyRows.get(compositeKey);
          const nextRow = existing
            ? { ...existing, ...update }
            : { id: `pdv-${policyRows.size + 1}`, ...create };
          policyRows.set(compositeKey, nextRow);
          return nextRow;
        },
      ),
    },
    auditEvent: {
      create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
        auditEvents.push(data);
        return data;
      }),
    },
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(prisma)),
  };

  return { prisma: prisma as never, policyRows, auditEvents };
}

describe("Sakhi Terms & Privacy Policy Document Management (Stage 5)", () => {
  it("loads baseline TERMS and PRIVACY documents cleanly when database is empty", async () => {
    const workspace = await loadPolicyDocumentsWorkspace({} as never);
    expect(workspace.documents.TERMS.published.version).toBe("v1.0");
    expect(workspace.documents.PRIVACY.published.version).toBe("v1.0");
    expect(workspace.documents.TERMS.published.bodyMarkdown).toContain("Terms and Conditions");
    expect(workspace.documents.PRIVACY.published.bodyMarkdown).toContain("Privacy Policy");
  });

  it("isolates drafts from published output, enforces optimistic concurrency, and syncs PolicyDocumentVersion rows", async () => {
    const { prisma, policyRows, auditEvents } = createInMemoryPolicyPrisma();

    // 1. Save draft for TERMS v2.0
    const afterDraft = await savePolicyDocumentDraft(
      prisma,
      "TERMS",
      {
        title: "Sakhi Terms and Conditions (2026 Edition)",
        versionLabel: "v2.0",
        summary: "Updated community moderation and SOS guidance.",
        bodyMarkdown: "# Terms v2.0\n\nUpdated legal clauses for verified members and SOS safety tools.",
        expectedDraftRevision: 1,
      },
      "Siddhu (ADM-001)",
      "staff-1",
    );

    expect(afterDraft.documents.TERMS.draftRevision).toBe(2);
    expect(auditEvents.some((e) => e.action === "policy_document.draft.saved")).toBe(true);

    // Public endpoint must still serve v1.0, NEVER draft v2.0!
    const publicBeforePublish = await getPublishedPolicyDocuments(prisma);
    expect(publicBeforePublish.terms.version).toBe("v1.0");

    // Stale draft revision -> 409 Conflict
    await expect(
      savePolicyDocumentDraft(
        prisma,
        "TERMS",
        {
          title: "Stale Overwrite",
          versionLabel: "v2.0",
          summary: "Stale",
          bodyMarkdown: "# Stale Terms\n\nShould be blocked by optimistic concurrency.",
          expectedDraftRevision: 1,
        },
        "Admin B",
        "staff-2",
      ),
    ).rejects.toThrow(ConflictException);

    // 2. Publish TERMS v2.0 atomically
    const afterPublish = await publishPolicyDocument(
      prisma,
      "TERMS",
      {
        changeNotes: "Approved by legal counsel",
        expectedDraftRevision: afterDraft.documents.TERMS.draftRevision,
      },
      "Siddhu (ADM-001)",
      "staff-1",
    );

    const liveTerms = afterPublish.documents.TERMS.published;
    expect(liveTerms.version).toBe("v2.0");
    expect(liveTerms.status).toBe("PUBLISHED");
    expect(liveTerms.policyDocumentVersionId).toBe("pdv-1");
    expect(liveTerms.contentHash).toBe(
      computePolicyContentHash(liveTerms.title, liveTerms.bodyMarkdown),
    );
    expect(policyRows.get("TERMS:v2.0")?.status).toBe("PUBLISHED");
    expect(auditEvents.some((e) => e.action === "policy_document.published")).toBe(true);

    // Public endpoint now serves v2.0!
    const publicAfterPublish = await getPublishedPolicyDocuments(prisma);
    expect(publicAfterPublish.terms.version).toBe("v2.0");

    // 3. Publishing duplicate version label v2.0 throws 409 Conflict
    await expect(
      publishPolicyDocument(
        prisma,
        "TERMS",
        {
          versionLabel: "v2.0",
          expectedDraftRevision: afterPublish.documents.TERMS.draftRevision,
        },
        "Siddhu (ADM-001)",
        "staff-1",
      ),
    ).rejects.toThrow(ConflictException);

    // 4. Publish TERMS v2.1 -> retires v2.0 in PolicyDocumentVersion!
    const afterV21 = await publishPolicyDocument(
      prisma,
      "TERMS",
      {
        title: "Sakhi Terms v2.1",
        versionLabel: "v2.1",
        bodyMarkdown: "# Terms v2.1\n\nRefined privacy boundaries and grievance contact details.",
        changeNotes: "Added grievance contact clause",
        expectedDraftRevision: afterPublish.documents.TERMS.draftRevision,
      },
      "Siddhu (ADM-001)",
      "staff-1",
    );
    expect(afterV21.documents.TERMS.published.version).toBe("v2.1");
    expect(policyRows.get("TERMS:v2.0")?.status).toBe("RETIRED");
    expect(policyRows.get("TERMS:v2.1")?.status).toBe("PUBLISHED");

    // 5. Restore historical v2.0 to draft without changing live v2.1
    const afterRestore = await restorePolicyDocumentVersionToDraft(
      prisma,
      "TERMS",
      {
        version: "v2.0",
        expectedDraftRevision: afterV21.documents.TERMS.draftRevision,
      },
      "Siddhu (ADM-001)",
      "staff-1",
    );
    expect(afterRestore.documents.TERMS.published.version).toBe("v2.1");
    expect(afterRestore.documents.TERMS.draft.title).toBe("Sakhi Terms and Conditions (2026 Edition)");
    expect(afterRestore.documents.TERMS.draft.versionLabel).toBe("v2.2");
    expect(auditEvents.some((e) => e.action === "policy_document.version.restored_to_draft")).toBe(true);
  });

  it("rejects unsupported document types and missing historical versions", async () => {
    const { prisma } = createInMemoryPolicyPrisma();
    await expect(
      savePolicyDocumentDraft(prisma, "UNKNOWN_TYPE", {}, "Admin", "staff-1"),
    ).rejects.toThrow(BadRequestException);

    await expect(
      restorePolicyDocumentVersionToDraft(prisma, "PRIVACY", { version: "v99.0" }, "Admin", "staff-1"),
    ).rejects.toThrow(NotFoundException);
  });

  it("rolls back only the savepoint and still publishes atomically when policy_document_versions is read-only (42501)", async () => {
    const { prisma, auditEvents } = createInMemoryPolicyPrisma();
    const sqlCalls: string[] = [];
    const anyPrisma = prisma as unknown as Record<string, any>;
    anyPrisma.$executeRawUnsafe = vi.fn(async (sql: string) => {
      sqlCalls.push(sql);
    });
    anyPrisma.policyDocumentVersion.updateMany = vi.fn(async () => {
      const err = new Error("permission denied for table policy_document_versions") as Error & {
        code?: string;
      };
      err.code = "42501";
      throw err;
    });

    const published = await publishPolicyDocument(
      prisma,
      "TERMS",
      {
        title: "Sakhi Terms v1.1",
        versionLabel: "v1.1",
        summary: "Updated staging terms",
        bodyMarkdown: "# Terms v1.1\n\nAuthoritative staging terms published cleanly with least-privilege DB role.",
        changeNotes: "Staging live publish verification",
        expectedDraftRevision: 1,
      },
      "Super Admin",
      "staff-1",
    );

    expect(published.documents.TERMS.published.version).toBe("v1.1");
    expect(published.documents.TERMS.published.policyDocumentVersionId).toBeNull();
    expect(sqlCalls).toEqual([
      "SAVEPOINT sakhi_policy_doc_mirror",
      "ROLLBACK TO SAVEPOINT sakhi_policy_doc_mirror",
      "RELEASE SAVEPOINT sakhi_policy_doc_mirror",
    ]);
    expect(auditEvents.some((e) => e.action === "policy_document.published")).toBe(true);
  });
});
