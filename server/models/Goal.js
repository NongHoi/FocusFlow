import mongoose from 'mongoose';

const goalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, index: true },
    label: { type: String, default: 'Mục tiêu' },
    priority: { type: String, enum: ['Cao', 'Trung bình', 'Thấp'], default: 'Trung bình' },
    title: { type: String, required: true, trim: true },
    projectId: { type: String, enum: ['personal', 'work', 'learning'], default: 'work' },
    timeHint: { type: String, default: 'Hôm nay' },
    done: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

goalSchema.index({ userId: 1, date: 1, order: 1 });

export const Goal = mongoose.model('Goal', goalSchema);
