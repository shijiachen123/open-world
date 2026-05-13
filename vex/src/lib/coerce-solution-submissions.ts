import type {DistributionStatus, PMFResult, SolutionSubmission} from '@/types/openworld';

function isPmfr(v: unknown): v is PMFResult {
  return v === 'passed' || v === 'pending_improvement' || v === 'failed';
}

function isDist(v: unknown): v is DistributionStatus {
  return v === 'none' || v === 'candidate_library' || v === 'recommended';
}

function parseAttachmentFiles(raw: unknown): {path: string; fileName: string}[] {
  if (!Array.isArray(raw)) return [];
  const out: {path: string; fileName: string}[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const path = typeof r.path === 'string' ? r.path : '';
    const fileName = typeof r.fileName === 'string' ? r.fileName : '';
    if (path.trim()) out.push({path, fileName});
  }
  return out;
}

/** 将 localStorage 中的旧版方案记录迁移为当前字段结构 */
export function coerceSolutionSubmissionsFromStorage(raw: unknown): SolutionSubmission[] {
  if (!Array.isArray(raw)) return [];
  const out: SolutionSubmission[] = [];
  for (const item of raw) {
    const s = coerceOne(item);
    if (s) out.push(s);
  }
  return out;
}

function coerceOne(raw: unknown): SolutionSubmission | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === 'string' ? o.id : '';
  const taskId = typeof o.taskId === 'string' ? o.taskId : '';
  const taskTitle = typeof o.taskTitle === 'string' ? o.taskTitle : '';
  if (!id || !taskId) return null;

  if (typeof o.agentHttpUrl === 'string') {
    return {
      id,
      taskId,
      taskTitle,
      agentHttpUrl: o.agentHttpUrl,
      sourceRepoUrl: typeof o.sourceRepoUrl === 'string' ? o.sourceRepoUrl : '',
      projectUrls: typeof o.projectUrls === 'string' ? o.projectUrls : '',
      supplementCoreFields: typeof o.supplementCoreFields === 'string' ? o.supplementCoreFields : '',
      testAccount: typeof o.testAccount === 'string' ? o.testAccount : '',
      testPassword: typeof o.testPassword === 'string' ? o.testPassword : '',
      deliveryNotes: typeof o.deliveryNotes === 'string' ? o.deliveryNotes : '',
      onlineDocUrls:
        typeof o.onlineDocUrls === 'string'
          ? o.onlineDocUrls
          : typeof o.attachmentNotes === 'string'
            ? o.attachmentNotes
            : '',
      onlineDocAccessNote:
        typeof o.onlineDocAccessNote === 'string'
          ? o.onlineDocAccessNote
          : '',
      attachmentFiles: parseAttachmentFiles(o.attachmentFiles),
      submittedAt: typeof o.submittedAt === 'string' ? o.submittedAt : new Date().toISOString(),
      pmfResult: o.pmfResult === null || o.pmfResult === undefined ? null : isPmfr(o.pmfResult) ? o.pmfResult : null,
      reusabilityScore: typeof o.reusabilityScore === 'number' ? o.reusabilityScore : null,
      pmfScore: typeof o.pmfScore === 'number' ? o.pmfScore : null,
      feasibilityScore: typeof o.feasibilityScore === 'number' ? o.feasibilityScore : null,
      stabilityScore: typeof o.stabilityScore === 'number' ? o.stabilityScore : null,
      report: typeof o.report === 'string' ? o.report : '',
      distributionStatus: isDist(o.distributionStatus) ? o.distributionStatus : 'none',
    };
  }

  const repoUrl = typeof o.repoUrl === 'string' ? o.repoUrl : '';
  const demoUrl = typeof o.demoUrl === 'string' ? o.demoUrl : '';
  const summary = typeof o.summary === 'string' ? o.summary : '';
  const highlights = typeof o.highlights === 'string' ? o.highlights : '';
  const techApproach = typeof o.techApproach === 'string' ? o.techApproach : '';
  const scenarios = typeof o.scenarios === 'string' ? o.scenarios : '';
  const reusabilityNote = typeof o.reusabilityNote === 'string' ? o.reusabilityNote : '';

  const supplement = [summary, highlights, techApproach, scenarios, reusabilityNote]
    .filter((x) => x.trim().length > 0)
    .join('\n\n');

  const attachmentLegacy = [repoUrl ? `代码仓库: ${repoUrl}` : '', demoUrl ? `Demo: ${demoUrl}` : '']
    .filter(Boolean)
    .join('\n');

  return {
    id,
    taskId,
    taskTitle,
    agentHttpUrl: demoUrl || repoUrl || '',
    sourceRepoUrl: repoUrl,
    projectUrls: demoUrl && demoUrl !== repoUrl ? demoUrl : '',
    supplementCoreFields: supplement,
    testAccount: '',
    testPassword: '',
    deliveryNotes: summary || '（自旧版记录迁移，请在新提交中补充交付说明）',
    onlineDocUrls: attachmentLegacy,
    onlineDocAccessNote: '',
    attachmentFiles: [],
    submittedAt: typeof o.submittedAt === 'string' ? o.submittedAt : new Date().toISOString(),
    pmfResult: o.pmfResult === null || o.pmfResult === undefined ? null : isPmfr(o.pmfResult) ? o.pmfResult : null,
    reusabilityScore: typeof o.reusabilityScore === 'number' ? o.reusabilityScore : null,
    pmfScore: typeof o.pmfScore === 'number' ? o.pmfScore : null,
    feasibilityScore: typeof o.feasibilityScore === 'number' ? o.feasibilityScore : null,
    stabilityScore: typeof o.stabilityScore === 'number' ? o.stabilityScore : null,
    report: typeof o.report === 'string' ? o.report : '',
    distributionStatus: isDist(o.distributionStatus) ? o.distributionStatus : 'none',
  };
}
