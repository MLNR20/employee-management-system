import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";
import { refreshSessionsField } from "../refreshSessions.js";

const administratorsSchema = createEntitySchema({
    first_name: {
        type: String,
        required: true,
        trim: true
    },
    last_name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    username:{
        type: String,
        required:true,
        unique: true,
        trim:true
    },
    password:{
        type: String,
        required: true,
    },
    // One for each signed-in device.
    refreshSessions: refreshSessionsField,
});

export const AdministratorModel = mongoose.model("administrators", administratorsSchema);
