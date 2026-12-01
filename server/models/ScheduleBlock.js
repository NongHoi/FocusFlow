import mongoose from 'mongoose';

const scheduleBlockSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, index: true },
    hour: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    projectId: { type: String, enum: ['personal', 'work', 'learning'], default: 'work' },
    duration: { type: String, default: '60p' },
    taskId: { type: String, default: null },
  },
  { timestamps: true }
);

scheduleBlockSchema.index({ userId: 1, date: 1, hour: 1 });

export const ScheduleBlock = mongoose.model('ScheduleBlock', scheduleBlockSchema);
