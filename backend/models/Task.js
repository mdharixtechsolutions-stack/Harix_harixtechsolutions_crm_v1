export const TaskSchema = {
  taskNo: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String },
  project: { type: String, required: true },
  assignedToId: { type: String, required: true },
  assignedToName: { type: String, required: true },
  priority: { type: String, default: 'Medium' },
  status: { type: String, default: 'In Progress' },
  deadline: { type: String, required: true },
  estimatedHours: { type: Number, default: 0 },
  actualHoursWorked: { type: Number, default: 0 },
  progressPercent: { type: Number, default: 0 }
};

export default TaskSchema;
