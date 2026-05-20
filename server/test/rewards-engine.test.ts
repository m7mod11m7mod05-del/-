import { describe, expect, it } from "vitest";
import { calculateRewardLevel, mapMutationToRewardEvent, rewardRulesSnapshot } from "../rewards/reward-engine.js";

describe("integrated rewards engine", () => {
  it("maps platform mutations to reward events without changing frontend routes", () => {
    expect(mapMutationToRewardEvent("projects", "insert", { id: "p1" })).toBe("project.created");
    expect(mapMutationToRewardEvent("ideas", "insert", { id: "i1" })).toBe("idea.created");
    expect(mapMutationToRewardEvent("idea_comments", "insert", { id: "c1" })).toBe("comment.created");
    expect(mapMutationToRewardEvent("idea_votes", "insert", { id: "v1" })).toBe("vote.cast");
    expect(mapMutationToRewardEvent("projects", "delete", { id: "p1" })).toBeNull();
  });

  it("awards completion events only on meaningful state transitions", () => {
    expect(mapMutationToRewardEvent("startup_tasks", "update", { id: "t1", status: "completed" }, { id: "t1", status: "open" })).toBe("startup_task.completed");
    expect(mapMutationToRewardEvent("startup_tasks", "update", { id: "t1", status: "completed" }, { id: "t1", status: "completed" })).toBeNull();
    expect(mapMutationToRewardEvent("profiles", "update", { display_name: "Omar", bio: "Founder", avatar_url: "/a.png" }, { display_name: "Omar" })).toBe("profile.completed");
  });

  it("uses viral growth levels with deterministic thresholds", () => {
    expect(calculateRewardLevel(0)).toBe("new_contributor");
    expect(calculateRewardLevel(100)).toBe("active_contributor");
    expect(calculateRewardLevel(750)).toBe("innovation_ambassador");
    expect(calculateRewardLevel(15000)).toBe("innovation_icon");
    expect(rewardRulesSnapshot().levels.length).toBeGreaterThanOrEqual(8);
  });
});
