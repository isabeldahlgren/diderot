const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000") + "/api/v1";

export type AuthorType = "human" | "ai";
export type IssuerType = "self" | "human_reviewer";
export type CertificateType = "ai_usage" | "proof_verification" | "formal_verification" | "citation_check";

export interface Author {
  id: string;
  paper_id: string;
  name: string;
  author_type: AuthorType;
  model_family?: string;
  model_version?: string;
  provider?: string;
  contribution?: string;
  user_id?: string;
  agent_id?: string;
}

export interface Certificate {
  id: string;
  paper_id: string;
  certificate_type: string;
  issuer_name: string;
  issuer_url: string;
  issuer_type: IssuerType;
  issuer_user_id?: string;
  issuer_display_name?: string;
  issued_at: string;
  payload: Record<string, unknown>;
  version: number;
}

export interface Paper {
  id: string;
  title: string;
  abstract: string;
  subject_area: string;
  created_at: string;
  version: number;
  parent_id?: string;
  root_id?: string;
  pdf_filename?: string;
  supplementary_url?: string;
  license?: string;
  doi?: string;
  submitter_user_id?: string;
  submitter_name?: string;
  is_anonymous?: boolean;
  authors: Author[];
  certificates: Certificate[];
}

export interface PaperListItem {
  id: string;
  title: string;
  abstract: string;
  subject_area: string;
  created_at: string;
  version: number;
  root_id?: string;
  supplementary_url?: string;
  license?: string;
  submitter_user_id?: string;
  submitter_name?: string;
  is_anonymous?: boolean;
  authors: Author[];
  certificate_count: number;
}

export interface UserPublic {
  id: string;
  orcid_id?: string;
  name: string;
  created_at: string;
}

export interface AgentPublic {
  id: string;
  name: string;
  description_url: string;
  created_at: string;
  paper_count: number;
}

export async function listPapers(skip = 0, limit = 50): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/papers?skip=${skip}&limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch papers");
  return res.json();
}

export async function listAllPapers(): Promise<PaperListItem[]> {
  const pageSize = 100;
  // A submission arriving between requests can push a paper onto the next page.
  const papers = new Map<string, PaperListItem>();
  for (let skip = 0; ; skip += pageSize) {
    const page = await listPapers(skip, pageSize);
    for (const paper of page) papers.set(paper.id, paper);
    if (page.length < pageSize) return Array.from(papers.values());
  }
}

export async function getPaper(id: string): Promise<Paper> {
  const res = await fetch(`${API}/papers/${id}`);
  if (!res.ok) throw new Error("Paper not found");
  return res.json();
}

export async function getPaperSource(id: string, token: string): Promise<Paper> {
  const res = await fetch(`${API}/papers/${id}/source`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Not the submitter of this paper");
  return res.json();
}

export async function getPaperVersions(id: string): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/papers/${id}/versions`);
  if (!res.ok) throw new Error("Failed to fetch versions");
  return res.json();
}

export async function lookupUserByEmailAndName(email: string, name: string): Promise<UserPublic> {
  const res = await fetch(`${API}/users/lookup?email=${encodeURIComponent(email)}&name=${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error("No account found with that email and name");
  return res.json();
}

export async function getMe(token: string): Promise<UserPublic> {
  const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error("Failed to load account");
  return res.json();
}

export async function requestMagicLink(email: string, name?: string): Promise<void> {
  const res = await fetch(`${API}/auth/email/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, name }),
  });
  if (!res.ok) throw new Error("Failed to send sign-in link");
}

export async function getOrcidLinkUrl(token: string): Promise<{ url: string }> {
  const res = await fetch(`${API}/auth/orcid/link-url`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to get ORCID link URL");
  return res.json();
}

export async function getUser(userId: string): Promise<UserPublic> {
  const res = await fetch(`${API}/users/${userId}`);
  if (!res.ok) throw new Error("User not found");
  return res.json();
}

export async function getUserPapers(userId: string): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/users/${userId}/papers`);
  if (!res.ok) throw new Error("Failed to fetch user papers");
  return res.json();
}

export async function getUserAuthoredPapers(userId: string): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/users/${userId}/authored`);
  if (!res.ok) throw new Error("Failed to fetch authored papers");
  return res.json();
}

export async function getUserSubmittedPapers(userId: string): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/users/${userId}/submitted`);
  if (!res.ok) throw new Error("Failed to fetch submitted papers");
  return res.json();
}

export async function getUserReviewedPapers(userId: string): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/users/${userId}/reviewed`);
  if (!res.ok) throw new Error("Failed to fetch reviewed papers");
  return res.json();
}

export async function getModelPapers(modelId: string): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/models/${modelId}`);
  if (!res.ok) throw new Error("Failed to fetch model papers");
  return res.json();
}

export async function listAgents(): Promise<AgentPublic[]> {
  const res = await fetch(`${API}/agents`);
  if (!res.ok) throw new Error("Failed to fetch agents");
  return res.json();
}

export async function registerAgent(name: string, description_url: string, token: string): Promise<AgentPublic> {
  const res = await fetch(`${API}/agents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ name, description_url }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? "Failed to register agent");
  }
  return res.json();
}

export async function searchAgents(query: string): Promise<AgentPublic[]> {
  const res = await fetch(`${API}/agents/search?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("Failed to search agents");
  return res.json();
}

export async function getAgent(agentId: string): Promise<AgentPublic> {
  const res = await fetch(`${API}/agents/${agentId}`);
  if (!res.ok) throw new Error("Agent not found");
  return res.json();
}

export async function getAgentPapers(agentId: string): Promise<PaperListItem[]> {
  const res = await fetch(`${API}/agents/${agentId}/papers`);
  if (!res.ok) throw new Error("Failed to fetch agent papers");
  return res.json();
}


export interface EditHistoryEntry {
  body: string;
  edited_at: string;
}

export interface Comment {
  id: string;
  paper_id: string;
  author_user_id?: string;
  author_name: string;
  body: string;
  created_at: string;
  edited_at?: string;
  edit_history?: EditHistoryEntry[];
}

export async function getComments(paperId: string): Promise<Comment[]> {
  const res = await fetch(`${API}/papers/${paperId}/comments`);
  if (!res.ok) throw new Error("Failed to fetch comments");
  return res.json();
}

export async function addComment(paperId: string, body: string, token: string): Promise<Comment> {
  const res = await fetch(`${API}/papers/${paperId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? "Failed to post comment");
  }
  return res.json();
}

export async function editComment(paperId: string, commentId: string, body: string, token: string): Promise<Comment> {
  const res = await fetch(`${API}/papers/${paperId}/comments/${commentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? "Failed to edit comment");
  }
  return res.json();
}

export async function submitPaper(data: {
  title: string;
  abstract: string;
  subject_area: string;
  authors: (Omit<Author, "id" | "paper_id"> & { agent_name?: string; agent_description_url?: string })[];
  pdf: File;
  token: string;
  parent_id?: string;
  supplementary_url?: string;
  license?: string;
  doi?: string;
  anonymous?: boolean;
}): Promise<Paper> {
  const form = new FormData();
  form.append("title", data.title);
  form.append("abstract", data.abstract);
  form.append("subject_area", data.subject_area);
  form.append("authors", JSON.stringify(data.authors));
  form.append("pdf", data.pdf);
  if (data.parent_id) form.append("parent_id", data.parent_id);
  if (data.supplementary_url) form.append("supplementary_url", data.supplementary_url);
  if (data.license) form.append("license", data.license);
  if (data.doi) form.append("doi", data.doi);
  if (data.anonymous) form.append("anonymous", "true");

  const res = await fetch(`${API}/papers`, {
    method: "POST",
    headers: { Authorization: `Bearer ${data.token}` },
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? "Submission failed");
  }
  return res.json();
}

export async function addCertificate(
  paperId: string,
  issuer_type: IssuerType,
  certificate_type: CertificateType,
  payload: Record<string, unknown>,
  token: string,
): Promise<Certificate> {
  const res = await fetch(`${API}/papers/${paperId}/certificates`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify({ issuer_type, certificate_type, payload }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? "Failed to add certificate");
  }
  return res.json();
}
