import { apiRequest } from "./api";
import type {
  AdminStatus,
  AskMatchResponse,
  BallEvent,
  ChatMessage,
  LeaderboardEntry,
  MatchDetail,
  MatchListItem,
  Prediction,
  PredictionBucket,
  PredictionWindow,
} from "@/types";

export async function fetchMatches(): Promise<MatchListItem[]> {
  const data = await apiRequest<{ matches: MatchListItem[] }>("/api/matches");
  return data.matches;
}

export async function fetchMatchDetail(matchId: string): Promise<MatchDetail> {
  return apiRequest<MatchDetail>(`/api/matches/${encodeURIComponent(matchId)}`);
}

export async function fetchBallsSince(
  matchId: string,
  since: number
): Promise<BallEvent[]> {
  const data = await apiRequest<{ balls: BallEvent[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`
  );
  return data.balls;
}

export async function fetchPredictionWindow(
  matchId: string
): Promise<PredictionWindow> {
  return apiRequest<PredictionWindow>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`
  );
}

export async function submitPrediction(
  matchId: string,
  innings: number,
  over: number,
  bucket: PredictionBucket
): Promise<Prediction> {
  return apiRequest<Prediction>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`,
    {
      method: "POST",
      body: JSON.stringify({ innings, over, bucket }),
    }
  );
}

export async function fetchLeaderboard(
  matchId: string
): Promise<LeaderboardEntry[]> {
  const data = await apiRequest<{ leaderboard: LeaderboardEntry[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/leaderboard`
  );
  return data.leaderboard;
}

export async function fetchChatMessages(
  matchId: string
): Promise<ChatMessage[]> {
  const data = await apiRequest<{ messages: ChatMessage[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`
  );
  return data.messages;
}

export async function postChatMessage(
  matchId: string,
  text: string
): Promise<ChatMessage> {
  return apiRequest<ChatMessage>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`,
    {
      method: "POST",
      body: JSON.stringify({ text }),
    }
  );
}

export async function askMatch(
  matchId: string,
  question: string
): Promise<AskMatchResponse> {
  return apiRequest<AskMatchResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/ask`,
    {
      method: "POST",
      body: JSON.stringify({ question }),
    }
  );
}

export async function fetchAdminStatus(): Promise<AdminStatus> {
  return apiRequest<AdminStatus>("/api/admin/status");
}

export async function controlSimulation(
  matchId: string,
  action: "start" | "pause" | "step" | "status" | "reset"
): Promise<{
  match_id: string;
  action: string;
  running: boolean;
  status: string;
  latest_seq: number;
  message: string;
  ball: BallEvent | null;
}> {
  return apiRequest(
    `/api/matches/${encodeURIComponent(matchId)}/simulate`,
    {
      method: "POST",
      body: JSON.stringify({ action }),
    }
  );
}
