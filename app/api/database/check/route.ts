import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseServiceRole = process.env.ADMIN_PASSWORD || "";

  if (!supabaseUrl || !supabaseServiceRole) {
    return NextResponse.json({
      success: false,
      error: "Supabase URL or Service Role key is missing in environment variables.",
    });
  }

  // Use service role to inspect system catalog
  const supabase = createClient(supabaseUrl, supabaseServiceRole, {
    auth: { persistSession: false }
  });

  const requiredTables = [
    "employees",
    "time_records",
    "admin_users",
    "monthly_closings",
    "change_history"
  ];

  const tableStatus: Record<string, boolean> = {};
  let allCreated = true;

  try {
    for (const table of requiredTables) {
      // Query information_schema or try a lightweight SELECT
      const { error } = await supabase
        .from(table)
        .select("id")
        .limit(1);

      if (error && error.code === "PGRST116") {
        // PGRST116 means no rows found, but the table exists!
        tableStatus[table] = true;
      } else if (error && error.message.includes("does not exist")) {
        tableStatus[table] = false;
        allCreated = false;
      } else if (error) {
        // Any other database error might indicate existence but empty/other issue
        // Let's fallback to information_schema check
        const { data: schemaData, error: schemaError } = await supabase
          .rpc("check_table_exists", { table_name: table });

        if (!schemaError && schemaData === true) {
          tableStatus[table] = true;
        } else {
          // Fallback to testing a raw SELECT with limit 0
          const { error: selectError } = await supabase.from(table).select("*").limit(0);
          if (selectError && selectError.message.includes("does not exist")) {
            tableStatus[table] = false;
            allCreated = false;
          } else {
            tableStatus[table] = true;
          }
        }
      } else {
        tableStatus[table] = true;
      }
    }

    return NextResponse.json({
      success: true,
      allCreated,
      tables: tableStatus,
    });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: err.message || "An error occurred while inspecting database schema.",
    });
  }
}
