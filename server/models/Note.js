import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'Ghi chú mới', trim: true },
    content: { type: String, default: '' },
    pinned: { type: Boolean, default: false },
    tags: { type: [String], default: ['#ghichu'] },
    linkedTaskIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const Note = mongoose.model('Note', noteSchema);

