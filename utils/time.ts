// Time calculation and formatting utilities for PONTOS ADM

/**
 * Converts HH:MM string to total minutes from start of day
 */
export function timeStringToMinutes(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const cleaned = timeStr.replace('h', ':').trim();
  const parts = cleaned.split(':');
  if (parts.length < 2) return 0;
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
}

/**
 * Converts total minutes to duration string format (e.g., "08h35")
 */
export function minutesToHM(minutes: number): string {
  const absMins = Math.abs(minutes);
  const hrs = Math.floor(absMins / 60);
  const mins = absMins % 60;
  return `${String(hrs).padStart(2, '0')}h${String(mins).padStart(2, '0')}`;
}

/**
 * Converts total minutes to signed balance format (e.g., "+02:15", "-01:40", "00:00")
 */
export function minutesToSignedHM(minutes: number): string {
  if (minutes === 0) return '00:00';
  const sign = minutes > 0 ? '+' : '-';
  const absMins = Math.abs(minutes);
  const hrs = Math.floor(absMins / 60);
  const mins = absMins % 60;
  return `${sign}${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * Calculates work duration in minutes based on clock inputs
 */
export function calculateWorkedMinutes(
  entrada?: string | null,
  saidaAlmoco?: string | null,
  retornoAlmoco?: string | null,
  saida?: string | null
): number {
  if (!entrada || !saida) return 0;

  const mEntrada = timeStringToMinutes(entrada);
  const mSaidaAlmoco = saidaAlmoco ? timeStringToMinutes(saidaAlmoco) : 0;
  const mRetornoAlmoco = retornoAlmoco ? timeStringToMinutes(retornoAlmoco) : 0;
  const mSaida = timeStringToMinutes(saida);

  // If there's lunch break recorded
  if (mSaidaAlmoco > mEntrada && mRetornoAlmoco > mSaidaAlmoco && mSaida > mRetornoAlmoco) {
    const morningPart = mSaidaAlmoco - mEntrada;
    const afternoonPart = mSaida - mRetornoAlmoco;
    return morningPart + afternoonPart;
  }

  // Fallback: simple difference if lunch is not specified or incomplete
  if (mSaida > mEntrada) {
    const totalDiff = mSaida - mEntrada;
    // Deduct standard 1-hour lunch break if total duration is over 6 hours and lunch was not explicitly filled
    if (totalDiff > 360) {
      return totalDiff - 60;
    }
    return totalDiff;
  }

  return 0;
}

/**
 * Calculates the standard daily interval taken
 */
export function calculateIntervalMinutes(
  saidaAlmoco?: string | null,
  retornoAlmoco?: string | null
): number {
  if (!saidaAlmoco || !retornoAlmoco) return 0;
  const mSaida = timeStringToMinutes(saidaAlmoco);
  const mRetorno = timeStringToMinutes(retornoAlmoco);
  if (mRetorno > mSaida) {
    return mRetorno - mSaida;
  }
  return 0;
}

/**
 * Calculates the day's hours and variance (saldo) based on record flags and employee schedule
 */
export function calculateDayRecord(params: {
  entrada?: string | null;
  saida_almoco?: string | null;
  retorno_almoco?: string | null;
  saida?: string | null;
  jornada_diaria: string; // e.g. "08:00"
  atestado: boolean;
  declaracao: boolean;
  falta: boolean;
  folga: boolean;
  feriado: boolean;
  licenca: boolean;
}) {
  const {
    entrada,
    saida_almoco,
    retorno_almoco,
    saida,
    jornada_diaria,
    atestado,
    declaracao,
    falta,
    folga,
    feriado,
    licenca,
  } = params;

  const expectedMinutes = timeStringToMinutes(jornada_diaria);

  // 1. If special exemption (Atestado, Declaração, Folga, Feriado, Licença)
  // These count as fully compensated or non-negative days depending on the type
  if (atestado || declaracao || licenca || feriado) {
    // These are fully justified: hours worked matches expected, and saldo is 0
    return {
      horas_trabalhadas_minutos: expectedMinutes,
      saldo_minutos: 0,
      atraso_minutos: 0,
      saida_antecipada_minutos: 0,
    };
  }

  if (folga) {
    // Rest day: hours worked is 0, expected is 0, saldo is 0
    return {
      horas_trabalhadas_minutos: 0,
      saldo_minutos: 0,
      atraso_minutos: 0,
      saida_antecipada_minutos: 0,
    };
  }

  // 2. If Faltas
  if (falta) {
    // Complete absence: 0 hours worked, negative full day's expectation
    return {
      horas_trabalhadas_minutos: 0,
      saldo_minutos: -expectedMinutes,
      atraso_minutos: 0,
      saida_antecipada_minutos: 0,
    };
  }

  // 3. Regular working day
  const workedMinutes = calculateWorkedMinutes(entrada, saida_almoco, retorno_almoco, saida);
  const saldoMinutos = workedMinutes - expectedMinutes;

  // Calculate delays/atrasos relative to scheduled entry if available (simple approximation)
  // Normally: entry delay + lunch extension + early departure
  let atrasoMinutos = 0;
  let saidaAntecipadaMinutos = 0;

  if (workedMinutes < expectedMinutes) {
    const diff = expectedMinutes - workedMinutes;
    // If worked less than expected, we classify it as negative saldo (missing hours)
    // We can also compute delays if entrance or departures are late/early
    atrasoMinutos = diff;
  }

  return {
    horas_trabalhadas_minutos: workedMinutes,
    saldo_minutos: saldoMinutos,
    atraso_minutos: atrasoMinutos > 0 ? atrasoMinutos : 0,
    saida_antecipada_minutos: saidaAntecipadaMinutos,
  };
}
