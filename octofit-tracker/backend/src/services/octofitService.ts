import { Activity, Team, User, Workout } from '../models/index.js';

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function notFound(message: string) {
  return Object.assign(new Error(message), { status: 404 });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw badRequest('Activity details are required');
  const { userId, teamId, type, minutes } = input;
  if (!isObjectId(userId) || !isObjectId(teamId)) throw badRequest('Valid userId and teamId are required');
  if (typeof type !== 'string' || !type.trim()) throw badRequest('Activity type is required');
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw badRequest('Minutes must be a positive number');
  }

  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) throw notFound('The specified user or team was not found');

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw badRequest('Team details are required');
  const { name, mascot } = input;
  const members = input.members ?? [];
  if (typeof name !== 'string' || !name.trim()) throw badRequest('Team name is required');
  if (typeof mascot !== 'string' || !mascot.trim()) throw badRequest('Team mascot is required');
  if (!Array.isArray(members) || !members.every(isObjectId)) {
    throw badRequest('Team members must be an array of valid user IDs');
  }

  const uniqueMemberIds = [...new Set(members)];
  const foundMembers = await User.countDocuments({ _id: { $in: uniqueMemberIds } });
  if (foundMembers !== uniqueMemberIds.length) throw notFound('One or more team members were not found');

  return Team.create({ name: name.trim(), mascot: mascot.trim(), members: uniqueMemberIds });
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().select('name').lean(),
    Activity.aggregate<{ _id: string; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map(totals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: pointsByTeam.get(team._id.toString()) ?? 0 }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

function activityFocus(type: string) {
  const normalized = type.toLowerCase();
  if (/run|cycl|walk|cardio|aerobic/.test(normalized)) return 'endurance';
  if (/strength|weight|resistance/.test(normalized)) return 'strength';
  if (/yoga|stretch|mobility/.test(normalized)) return 'mobility';
  return undefined;
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw notFound('User was not found');

  const recentActivity = await Activity.findOne({
    user: user._id,
    occurredAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
  }).sort({ occurredAt: -1 }).select('type').lean();
  const recentFocus = recentActivity && activityFocus(recentActivity.type);
  const focus = recentFocus || user.fitnessGoal.toLowerCase();
  const workouts = await Workout.find().lean();
  return workouts
    .sort((left, right) => {
      const leftMatch = left.focus.toLowerCase() === focus ? 0 : 1;
      const rightMatch = right.focus.toLowerCase() === focus ? 0 : 1;
      return leftMatch - rightMatch || left.title.localeCompare(right.title);
    })
    .map((workout) => ({
      ...workout,
      reason: recentFocus && recentActivity
        ? `Recommended based on your recent ${recentActivity.type} activity.`
        : `Recommended to support your ${user.fitnessGoal} goal.`,
    }));
}

export { User };
