const {
  getCurrentUtcDateString,
  toPublicTask
} = require("../utils/taskValidation");

const TASK_COLUMNS =
  "id, user_id, title, course, description, due_date, status, created_at, updated_at";

function createDashboardController(db, options = {}) {
  const getCurrentDate =
    typeof options.getCurrentDate === "function"
      ? options.getCurrentDate
      : getCurrentUtcDateString;

  const summaryStmt = db.prepare(`
    SELECT
      COUNT(*) AS total_tasks,
      COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_tasks,
      COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_tasks
    FROM tasks
    WHERE user_id = ?
  `);

  const upcomingTasksStmt = db.prepare(`
    SELECT ${TASK_COLUMNS}
    FROM tasks
    WHERE user_id = ?
      AND status = 'pending'
      AND due_date >= ?
    ORDER BY due_date ASC, id ASC
    LIMIT 5
  `);

  function getDashboard(req, res, next) {
    try {
      const userId = req.user.id;
      const referenceDate = getCurrentDate();

      const stats = summaryStmt.get(userId);
      const totalTasks = Number(stats.total_tasks) || 0;
      const pendingTasks = Number(stats.pending_tasks) || 0;
      const completedTasks = Number(stats.completed_tasks) || 0;

      const completionRate =
        totalTasks === 0
          ? 0
          : Math.round((completedTasks / totalTasks) * 10000) / 100;

      const upcomingRows = upcomingTasksStmt.all(userId, referenceDate);
      const upcomingTasks = upcomingRows.map(toPublicTask);

      return res.status(200).json({
        success: true,
        summary: {
          totalTasks,
          pendingTasks,
          completedTasks,
          completionRate
        },
        referenceDate,
        upcomingTasks
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getDashboard
  };
}

module.exports = {
  createDashboardController
};
