import { Schema, model, type InferSchemaType } from 'mongoose';

const roleSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: null },
    /** Permission strings, may include `*` and `<resource>.*` wildcards. */
    permissions: { type: [String], default: [] },
    /** System roles cannot be deleted or renamed through the API. */
    isSystem: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type RoleDocument = InferSchemaType<typeof roleSchema>;
export const Role = model('Role', roleSchema);
