export type UserRole = "fan" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface BallEvent {
  type?: string;
  seq: number;
  match_id: string;
  innings: number;
  over: number;
  ball: number;
  over_number: number;
  ball_number: number;
  batting_team: string;
  striker: string;
  non_striker: string;
  bowler: string;
  runs: number;
  batter_runs: number;
  extra_runs: number;
  total_runs: number;
  extra_type: "wide" | "no_ball" | "bye" | "leg_bye" | null;
  wicket: boolean;
  wicket_type: string | null;
  dismissed_player: string | null;
  is_legal: boolean;
  commentary: string | null;
  created_at: string | null;
}

export interface BatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strike_rate: number;
  is_out: boolean;
  dismissal: string | null;
  is_striker: boolean;
  is_non_striker: boolean;
}

export interface BowlerStat {
  name: string;
  overs: string;
  legal_balls: number;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  wides: number;
  no_balls: number;
}

export interface OverSummary {
  innings: number;
  over_number: number;
  runs: number;
  wickets: number;
  legal_balls: number;
  is_complete: boolean;
  deliveries: string[];
}

export interface InningsScoreboard {
  innings: number;
  batting_team: string;
  bowling_team: string;
  runs: number;
  wickets: number;
  legal_balls: number;
  overs: string;
  decimal_overs: number;
  run_rate: number;
  extras_total: number;
  extras_breakdown: Record<string, number>;
  fours: number;
  sixes: number;
  batters: BatterStat[];
  bowlers: BowlerStat[];
  over_summaries: OverSummary[];
  fall_of_wickets: string[];
}

export interface InningsSummary {
  innings: number;
  cycle_number: number;
  batting_team: string;
  total_runs: number;
  wickets: number;
  overs_notation: string;
  run_rate: number;
  highlights: string[];
  created_at: string | null;
}

export interface MatchListItem {
  id: string;
  name: string;
  team_a: string;
  team_b: string;
  status: "scheduled" | "live" | "paused" | "completed";
  current_innings: number;
  total_overs: number;
  latest_seq: number;
  current_score: number;
  current_wickets: number;
  current_overs: string;
  run_rate: number;
  batting_team: string;
  simulator_running: boolean;
  target: number | null;
  cycle_number: number;
}

export interface MatchDetail {
  id: string;
  name: string;
  team_a: string;
  team_b: string;
  status: "scheduled" | "live" | "paused" | "completed";
  current_innings: number;
  total_overs: number;
  latest_seq: number;
  cycle_number: number;
  target: number | null;
  required_runs: number | null;
  required_run_rate: number | null;
  result_text: string | null;
  simulator_running: boolean;
  current_scoreboard: InningsScoreboard | null;
  innings_scoreboards: InningsScoreboard[];
  innings_summaries: InningsSummary[];
  recent_balls: BallEvent[];
}

export type PredictionBucket = "0-5" | "6-10" | "11+";

export interface Prediction {
  id: number;
  user_id: number;
  match_id: string;
  innings: number;
  over: number;
  over_number: number;
  bucket: PredictionBucket;
  points: number | null;
  status: "pending" | "scored";
  actual_runs: number | null;
  created_at: string | null;
}

export interface PredictionWindow {
  match_id: string;
  current_innings: number;
  next_open_over: number;
  total_overs: number;
  is_open: boolean;
  locked_reason: string | null;
  predictions: Prediction[];
}

export interface LeaderboardEntry {
  rank: number;
  user_id: number;
  name: string;
  total_points: number;
  correct_predictions: number;
  adjacent_predictions: number;
  total_predictions: number;
}

export interface ChatMessage {
  id: number;
  match_id: string;
  user_id: number;
  username: string;
  text: string;
  moderation_status: string;
  created_at: string | null;
}

export interface AskMatchResponse {
  answer: string;
  verified: boolean;
  source: string;
  verified_data: Record<string, unknown> | null;
}

export interface AdminStatus {
  environment: string;
  database_dialect: string;
  redis_connected: boolean;
  gemini_configured: boolean;
  active_ws_connections: number;
  ws_connections_by_match: Record<string, number>;
  matches: Array<{
    id: string;
    name: string;
    status: string;
    current_innings: number;
    latest_seq: number;
    simulator_running: boolean;
    worker_id: string | null;
    last_heartbeat: string | null;
    cycle_number: number;
  }>;
}

export type ConnectionState = "connecting" | "live" | "reconnecting" | "offline";
