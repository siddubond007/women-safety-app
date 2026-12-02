import { adminApi } from "./api/adminApi";
import type {
  ManagedPolicyDocumentType,
  PolicyDocumentsWorkspaceResponse,
} from "../types/visualConfig";

export const policyDocumentsService = {
  async loadWorkspace(): Promise<PolicyDocumentsWorkspaceResponse> {
    return adminApi<PolicyDocumentsWorkspaceResponse>("/admin-review/policy-documents");
  },

  async saveDraft(
    documentType: ManagedPolicyDocumentType,
    payload: {
      title: string;
      versionLabel: string;
      summary: string;
      bodyMarkdown: string;
      expectedDraftRevision: number;
    },
  ): Promise<PolicyDocumentsWorkspaceResponse> {
    return adminApi<PolicyDocumentsWorkspaceResponse>(
      `/admin-review/policy-documents/${encodeURIComponent(documentType)}/draft`,
      {
        method: "PUT",
        body: payload,
      },
    );
  },

  async publish(
    documentType: ManagedPolicyDocumentType,
    payload: {
      title: string;
      versionLabel: string;
      summary: string;
      bodyMarkdown: string;
      changeNotes: string;
      expectedDraftRevision: number;
    },
  ): Promise<PolicyDocumentsWorkspaceResponse> {
    return adminApi<PolicyDocumentsWorkspaceResponse>(
      `/admin-review/policy-documents/${encodeURIComponent(documentType)}/publish`,
      {
        method: "POST",
        body: payload,
      },
    );
  },

  async restoreVersion(
    documentType: ManagedPolicyDocumentType,
    version: string,
    expectedDraftRevision: number,
  ): Promise<PolicyDocumentsWorkspaceResponse> {
    return adminApi<PolicyDocumentsWorkspaceResponse>(
      `/admin-review/policy-documents/${encodeURIComponent(documentType)}/restore`,
      {
        method: "POST",
        body: { version, expectedDraftRevision },
      },
    );
  },
};
