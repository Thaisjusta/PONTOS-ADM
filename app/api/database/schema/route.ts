import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const filePath = path.join(process.cwd(), "database_schema.sql");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({
        success: false,
        error: "Database schema file not found.",
      }, { status: 404 });
    }

    const schema = fs.readFileSync(filePath, "utf8");
    return NextResponse.json({
      success: true,
      schema,
    });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: err.message,
    }, { status: 500 });
  }
}
