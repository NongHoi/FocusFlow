import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, default: '', index: true },
    title: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['Cao', 'Trung bình', 'Thấp'], default: 'Trung bình' },
    projectId: { type: String, enum: ['personal', 'work', 'learning'], default: 'work' },
    tag: { type: String, default: 'Mới' },
    duration: { type: String, default: '30p' },
    done: { type: Boolean, default: false },
    isFocusGoal: { type: Boolean, default: false },
    order: { type: Number, default: null },
  },
  { timestamps: true }
);

export const Task = mongoose.model('Task', taskSchema);

