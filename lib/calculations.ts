import { TimeRecord, Employee } from "./supabase";

export interface WorkCalculations {
  workedMinutes: number;        // minutes worked (total shift time minus breaks)
  breakMinutes: number;         // total break time in minutes
  expectedMinutes: number;      // expected 8 hours (480 minutes)
  balanceMinutes: number;       // workedMinutes - expectedMinutes (positive or negative)
  delayMinutes: number;         // delay relative to 08:00 AM (in minutes)
  earlyDepartureMinutes: number;// early departure relative to 05:00 PM (17:00) (in minutes)
  isOvertime: boolean;
}

/**
 * Calculates real-time workday parameters for a given time record
 */
export function calculateRecordDetails(
  record: TimeRecord, 
  standardStartStr = "08:00", 
  standardEndStr = "17:00"
): WorkCalculations {
  // We use the date part of the clock_in to correctly match timezone hours
  const clockIn = new Date(record.clock_in);
  const clockOut = record.clock_out ? new Date(record.clock_out) : null;

  // 1. Calculate break duration
  let breakMs = 0;
  record.breaks.forEach((b) => {
    const start = new Date(b.start);
    const end = b.end ? new Date(b.end) : new Date();
    breakMs += end.getTime() - start.getTime();
  });
  const breakMinutes = Math.floor(breakMs / (1000 * 60));

  // 2. Worked minutes
  const endRef = clockOut || new Date();
  const totalShiftMs = endRef.getTime() - clockIn.getTime();
  const workedMinutes = Math.max(0, Math.floor(totalShiftMs / (1000 * 60)) - breakMinutes);

  const expectedMinutes = 480; // 8 hours standard
  const balanceMinutes = workedMinutes - expectedMinutes;

  // 3. Delay (Atraso)
  // Calculate delay based on standard start time of 08:00 local time
  const startHour = parseInt(standardStartStr.split(":")[0]) || 8;
  const startMin = parseInt(standardStartStr.split(":")[1]) || 0;
  
  const inHour = clockIn.getHours();
  const inMin = clockIn.getMinutes();
  
  const inTotalMins = inHour * 60 + inMin;
  const startTotalMins = startHour * 60 + startMin;
  
  const delayMinutes = inTotalMins > startTotalMins ? (inTotalMins - startTotalMins) : 0;

  // 4. Early Departure (Saída Antecipada)
  let earlyDepartureMinutes = 0;
  if (clockOut) {
    const endHour = parseInt(standardEndStr.split(":")[0]) || 17;
    const endMin = parseInt(standardEndStr.split(":")[1]) || 0;
    
    const outHour = clockOut.getHours();
    const outMin = clockOut.getMinutes();
    
    const outTotalMins = outHour * 60 + outMin;
    const endTotalMins = endHour * 60 + endMin;
    
    earlyDepartureMinutes = outTotalMins < endTotalMins ? (endTotalMins - outTotalMins) : 0;
  }

  return {
    workedMinutes,
    breakMinutes,
    expectedMinutes,
    balanceMinutes,
    delayMinutes,
    earlyDepartureMinutes,
    isOvertime: balanceMinutes > 0,
  };
}

/**
 * Calculates accumulated bank balance in minutes for an employee
 */
export function calculateEmployeeAccumulatedBank(employeeId: string, records: TimeRecord[]): number {
  const empRecords = records.filter(r => r.employee_id === employeeId && r.status === "Completed");
  return empRecords.reduce((acc, record) => {
    const details = calculateRecordDetails(record);
    return acc + details.balanceMinutes;
  }, 0);
}

/**
 * Formats minutes into a readable hours and minutes format, e.g. "+01h 15m" or "-02h 45m"
 */
export function formatMinutesWithSign(totalMins: number): string {
  const sign = totalMins >= 0 ? "+" : "-";
  const absMins = Math.abs(totalMins);
  const hrs = Math.floor(absMins / 60);
  const mins = absMins % 60;
  return `${sign}${hrs.toString().padStart(2, "0")}h ${mins.toString().padStart(2, "0")}m`;
}

/**
 * Formats standard minutes duration into e.g. "01h 15m"
 */
export function formatMinutesStandard(totalMins: number): string {
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs.toString().padStart(2, "0")}h ${mins.toString().padStart(2, "0")}m`;
}
