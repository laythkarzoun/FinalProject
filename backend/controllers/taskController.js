const {
  parseTaskId,
  validateCreateTaskInput,
  validateUpdateTaskInput,
  validateStatusUpdateInput,
  validateTaskListQuery,
  escapeLikePattern,
  toPublicTask
} = require("../utils/taskValidation");

const TASK_COLUMNS =
  "id, user_id, title, course, description, due_date, status, created_at, updated_at";

function createTaskController(db) {
  const listAllUserTasksStmt = db.prepare(`
    SELECT ${TASK_COLUMNS}
    FROM tasks
    WHERE user_id = ?
    ORDER BY due_date ASC, id ASC
  `);

  const listUserTasksByStatusStmt = db.prepare(`
    SELECT ${TASK_COLUMNS}
    FROM tasks
    WHERE user_id = ?
      AND status = ?
    ORDER BY due_date ASC, id ASC
  `);

  const listUserTasksBySearchStmt = db.prepare(`
    SELECT ${TASK_COLUMNS}
    FROM tasks
    WHERE user_id = ?
      AND lower(title) LIKE lower(?) ESCAPE '\\'
    ORDER BY due_date ASC, id ASC
  `);

  const listUserTasksByStatusAndSearchStmt = db.prepare(`
    SELECT ${TASK_COLUMNS}
    FROM tasks
    WHERE user_id = ?
      AND status = ?
      AND lower(title) LIKE lower(?) ESCAPE '\\'
    ORDER BY due_date ASC, id ASC
  `);

  const findTaskByIdAndUserStmt = db.prepare(`
    SELECT ${TASK_COLUMNS}
    FROM tasks
    WHERE id = ? AND user_id = ?
  `);

  const insertTaskStmt = db.prepare(`
    INSERT INTO tasks (user_id, title, course, description, due_date, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const updateTaskStmt = db.prepare(`
    UPDATE tasks
    SET title = ?,
        course = ?,
        description = ?,
        due_date = ?,
        status = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ?
  `);

  const updateTaskStatusStmt = db.prepare(`
    UPDATE tasks
    SET status = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ?
  `);

  const deleteTaskStmt = db.prepare(`
    DELETE FROM tasks
    WHERE id = ? AND user_id = ?
  `);

  function listTasks(req, res, next) {
    try {
      const validation = validateTaskListQuery(req.query);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid query parameters",
          errors: validation.errors
        });
      }

      const userId = req.user.id;
      const { status, search } = validation.data;
      const hasStatusFilter = status !== "all";
      const hasSearchFilter = search.length > 0;
      const likePattern = hasSearchFilter
        ? `%${escapeLikePattern(search)}%`
        : null;

      let rows;
      if (hasStatusFilter && hasSearchFilter) {
        rows = listUserTasksByStatusAndSearchStmt.all(
          userId,
          status,
          likePattern
        );
      } else if (hasStatusFilter) {
        rows = listUserTasksByStatusStmt.all(userId, status);
      } else if (hasSearchFilter) {
        rows = listUserTasksBySearchStmt.all(userId, likePattern);
      } else {
        rows = listAllUserTasksStmt.all(userId);
      }

      const tasks = rows.map(toPublicTask);

      return res.status(200).json({
        success: true,
        tasks,
        count: tasks.length,
        filters: {
          search,
          status
        }
      });
    } catch (err) {
      return next(err);
    }
  }

  function getTaskById(req, res, next) {
    try {
      const taskId = parseTaskId(req.params.id);
      if (taskId === null) {
        return res.status(400).json({
          success: false,
          message: "Invalid task ID"
        });
      }

      const row = findTaskByIdAndUserStmt.get(taskId, req.user.id);
      if (!row) {
        return res.status(404).json({
          success: false,
          message: "Task not found"
        });
      }

      return res.status(200).json({
        success: true,
        task: toPublicTask(row)
      });
    } catch (err) {
      return next(err);
    }
  }

  function createTask(req, res, next) {
    try {
      const validation = validateCreateTaskInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.errors
        });
      }

      const userId = req.user.id;
      const { title, course, description, due_date, status } = validation.data;

      const result = insertTaskStmt.run(
        userId,
        title,
        course,
        description,
        due_date,
        status
      );

      const createdTask = findTaskByIdAndUserStmt.get(
        Number(result.lastInsertRowid),
        userId
      );

      return res.status(201).json({
        success: true,
        message: "Task created successfully",
        task: toPublicTask(createdTask)
      });
    } catch (err) {
      return next(err);
    }
  }

  function updateTask(req, res, next) {
    try {
      const taskId = parseTaskId(req.params.id);
      if (taskId === null) {
        return res.status(400).json({
          success: false,
          message: "Invalid task ID"
        });
      }

      const validation = validateUpdateTaskInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.errors
        });
      }

      const userId = req.user.id;
      const existing = findTaskByIdAndUserStmt.get(taskId, userId);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Task not found"
        });
      }

      const updates = validation.data;
      const nextTitle =
        updates.title !== undefined ? updates.title : existing.title;
      const nextCourse =
        updates.course !== undefined ? updates.course : existing.course;
      const nextDescription =
        Object.prototype.hasOwnProperty.call(updates, "description")
          ? updates.description
          : existing.description;
      const nextDueDate =
        updates.due_date !== undefined ? updates.due_date : existing.due_date;
      const nextStatus =
        updates.status !== undefined ? updates.status : existing.status;

      updateTaskStmt.run(
        nextTitle,
        nextCourse,
        nextDescription,
        nextDueDate,
        nextStatus,
        taskId,
        userId
      );

      const updatedTask = findTaskByIdAndUserStmt.get(taskId, userId);

      return res.status(200).json({
        success: true,
        message: "Task updated successfully",
        task: toPublicTask(updatedTask)
      });
    } catch (err) {
      return next(err);
    }
  }

  function updateTaskStatus(req, res, next) {
    try {
      const taskId = parseTaskId(req.params.id);
      if (taskId === null) {
        return res.status(400).json({
          success: false,
          message: "Invalid task ID"
        });
      }

      const validation = validateStatusUpdateInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.errors
        });
      }

      const userId = req.user.id;
      const result = updateTaskStatusStmt.run(
        validation.data.status,
        taskId,
        userId
      );

      if (result.changes === 0) {
        return res.status(404).json({
          success: false,
          message: "Task not found"
        });
      }

      const updatedTask = findTaskByIdAndUserStmt.get(taskId, userId);

      return res.status(200).json({
        success: true,
        message: "Task status updated successfully",
        task: toPublicTask(updatedTask)
      });
    } catch (err) {
      return next(err);
    }
  }

  function deleteTask(req, res, next) {
    try {
      const taskId = parseTaskId(req.params.id);
      if (taskId === null) {
        return res.status(400).json({
          success: false,
          message: "Invalid task ID"
        });
      }

      const result = deleteTaskStmt.run(taskId, req.user.id);
      if (result.changes === 0) {
        return res.status(404).json({
          success: false,
          message: "Task not found"
        });
      }

      return res.status(200).json({
        success: true,
        message: "Task deleted successfully",
        deletedTaskId: taskId
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    listTasks,
    getTaskById,
    createTask,
    updateTask,
    updateTaskStatus,
    deleteTask
  };
}

module.exports = {
  createTaskController
};
