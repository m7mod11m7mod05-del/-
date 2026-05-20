// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/services/startupLabService.ts
// All data logic is encapsulated here. Uses mock data so the module works
// independently without requiring additional DB migrations.
// ─────────────────────────────────────────────────────────────────────────────

import type {
  StartupIdea,
  LabResource,
  MilestoneItem,
  StartupLabFilters,
  StartupStage,
} from "../types";

// ── Mock seed data ─────────────────────────────────────────────────────────

const MOCK_IDEAS: StartupIdea[] = [
  {
    id: "1",
    title: "AI-Powered Crop Disease Detection",
    description:
      "A mobile app that uses computer vision to identify crop diseases from photos, providing instant treatment recommendations to farmers in rural areas.",
    sector: "agritech",
    stage: "mvp",
    tags: ["AI", "mobile", "agriculture", "computer-vision"],
    authorId: "user-1",
    authorName: "Sara Al-Rashid",
    createdAt: "2025-11-10T09:00:00Z",
    upvotes: 42,
  },
  {
    id: "2",
    title: "Micro-Investment Platform for SMEs",
    description:
      "Enabling everyday citizens to invest as little as $10 in vetted local small businesses, democratizing access to SME funding.",
    sector: "fintech",
    stage: "validation",
    tags: ["fintech", "investment", "SME", "crowdfunding"],
    authorId: "user-2",
    authorName: "Karim Hassan",
    createdAt: "2025-12-01T14:30:00Z",
    upvotes: 28,
  },
  {
    id: "3",
    title: "Adaptive Learning for K-12",
    description:
      "A personalized curriculum engine that adapts lesson difficulty and style in real-time based on each student's performance patterns.",
    sector: "edtech",
    stage: "idea",
    tags: ["education", "AI", "personalization", "K-12"],
    authorId: "user-3",
    authorName: "Lina Mahmoud",
    createdAt: "2026-01-15T11:00:00Z",
    upvotes: 19,
  },
  {
    id: "4",
    title: "Remote Patient Monitoring SaaS",
    description:
      "IoT wearable integration platform that streams patient vitals to clinicians, reducing hospital readmissions by 30%.",
    sector: "healthtech",
    stage: "growth",
    tags: ["healthtech", "IoT", "SaaS", "telemedicine"],
    authorId: "user-4",
    authorName: "Omar Nasser",
    createdAt: "2025-09-20T08:00:00Z",
    upvotes: 67,
  },
  {
    id: "5",
    title: "Solar-as-a-Service for Households",
    description:
      "Zero upfront cost solar installations for homeowners, monetized via a monthly subscription model.",
    sector: "cleantech",
    stage: "scale",
    tags: ["solar", "cleantech", "subscription", "energy"],
    authorId: "user-5",
    authorName: "Nour Ibrahim",
    createdAt: "2025-07-05T16:00:00Z",
    upvotes: 91,
  },
];

const MOCK_RESOURCES: LabResource[] = [
  {
    id: "r1",
    title: "The Lean Startup — Key Frameworks",
    description: "A concise breakdown of Build-Measure-Learn loops and MVP thinking.",
    type: "article",
    url: "#",
    stage: "idea",
    isFeatured: true,
  },
  {
    id: "r2",
    title: "Customer Discovery Interview Template",
    description: "A 20-question script to validate your problem hypothesis with real users.",
    type: "template",
    url: "#",
    stage: "validation",
    isFeatured: true,
  },
  {
    id: "r3",
    title: "MVP Scope Checklist",
    description: "Decide what's in and out of your first release with this prioritization checklist.",
    type: "checklist",
    url: "#",
    stage: "mvp",
    isFeatured: false,
  },
  {
    id: "r4",
    title: "Growth Hacking 101",
    description: "Video walkthrough of the most effective growth channels for early-stage startups.",
    type: "video",
    url: "#",
    stage: "growth",
    isFeatured: true,
  },
  {
    id: "r5",
    title: "Fundraising Pitch Deck Template",
    description: "A battle-tested 12-slide deck structure used by top-funded startups.",
    type: "template",
    url: "#",
    stage: "scale",
    isFeatured: false,
  },
  {
    id: "r6",
    title: "Notion Startup OS",
    description: "An all-in-one workspace template for tracking OKRs, roadmaps, and team tasks.",
    type: "tool",
    url: "#",
    stage: "mvp",
    isFeatured: false,
  },
];

const MOCK_MILESTONES: Record<StartupStage, MilestoneItem[]> = {
  idea: [
    { id: "m1", label: "Define problem statement", description: "Write a one-sentence problem statement.", completed: false, stage: "idea" },
    { id: "m2", label: "Identify target user", description: "Describe who suffers most from this problem.", completed: false, stage: "idea" },
    { id: "m3", label: "Map existing solutions", description: "List 3–5 current alternatives and their gaps.", completed: false, stage: "idea" },
  ],
  validation: [
    { id: "m4", label: "Run 10 customer interviews", description: "Validate the problem is real and urgent.", completed: false, stage: "validation" },
    { id: "m5", label: "Build a landing page", description: "Gauge interest via signups before building.", completed: false, stage: "validation" },
    { id: "m6", label: "Define success metrics", description: "Decide what 'validated' looks like quantitatively.", completed: false, stage: "validation" },
  ],
  mvp: [
    { id: "m7", label: "Ship MVP to 20 users", description: "Get your first paying or engaged users.", completed: false, stage: "mvp" },
    { id: "m8", label: "Establish feedback loop", description: "Create a weekly cadence for user input.", completed: false, stage: "mvp" },
    { id: "m9", label: "Hit retention milestone", description: "Achieve 40%+ week-2 retention.", completed: false, stage: "mvp" },
  ],
  growth: [
    { id: "m10", label: "Identify primary growth channel", description: "Double down on your #1 acquisition channel.", completed: false, stage: "growth" },
    { id: "m11", label: "Reach 1,000 active users", description: "Hit your first meaningful user milestone.", completed: false, stage: "growth" },
    { id: "m12", label: "Achieve positive unit economics", description: "LTV > CAC consistently for 3 months.", completed: false, stage: "growth" },
  ],
  scale: [
    { id: "m13", label: "Close seed / Series A round", description: "Secure funding to fuel expansion.", completed: false, stage: "scale" },
    { id: "m14", label: "Build a leadership team", description: "Hire key C-suite or VP-level hires.", completed: false, stage: "scale" },
    { id: "m15", label: "Expand to new market", description: "Enter a second geographic or vertical market.", completed: false, stage: "scale" },
  ],
};

// ── Service API ────────────────────────────────────────────────────────────

export const startupLabService = {
  /** Fetch paginated + filtered startup ideas (mock). */
  async fetchIdeas(filters: StartupLabFilters): Promise<StartupIdea[]> {
    await new Promise((r) => setTimeout(r, 350)); // simulate network
    let results = [...MOCK_IDEAS];
    if (filters.stage !== "all") results = results.filter((i) => i.stage === filters.stage);
    if (filters.sector !== "all") results = results.filter((i) => i.sector === filters.sector);
    if (filters.search.trim()) {
      const q = filters.search.toLowerCase();
      results = results.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return results;
  },

  /** Fetch resources, optionally filtered by stage. */
  async fetchResources(stage?: StartupStage | "all"): Promise<LabResource[]> {
    await new Promise((r) => setTimeout(r, 200));
    if (!stage || stage === "all") return MOCK_RESOURCES;
    return MOCK_RESOURCES.filter((r) => r.stage === stage);
  },

  /** Fetch milestones for a given stage. */
  async fetchMilestones(stage: StartupStage): Promise<MilestoneItem[]> {
    await new Promise((r) => setTimeout(r, 150));
    return MOCK_MILESTONES[stage] ?? [];
  },

  /** Toggle upvote on an idea (optimistic, mock). */
  async toggleUpvote(ideaId: string, _userId: string): Promise<{ upvotes: number; hasUserUpvoted: boolean }> {
    await new Promise((r) => setTimeout(r, 100));
    const idea = MOCK_IDEAS.find((i) => i.id === ideaId);
    if (!idea) throw new Error("Idea not found");
    idea.hasUserUpvoted = !idea.hasUserUpvoted;
    idea.upvotes += idea.hasUserUpvoted ? 1 : -1;
    return { upvotes: idea.upvotes, hasUserUpvoted: idea.hasUserUpvoted };
  },

  /** Submit a new idea (mock — prepends to list). */
  async submitIdea(
    payload: Omit<StartupIdea, "id" | "createdAt" | "upvotes" | "hasUserUpvoted">
  ): Promise<StartupIdea> {
    await new Promise((r) => setTimeout(r, 400));
    const newIdea: StartupIdea = {
      ...payload,
      id: `local-${Date.now()}`,
      createdAt: new Date().toISOString(),
      upvotes: 0,
      hasUserUpvoted: false,
    };
    MOCK_IDEAS.unshift(newIdea);
    return newIdea;
  },
};
