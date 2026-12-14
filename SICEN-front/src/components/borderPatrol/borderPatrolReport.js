function emptyBucket() {
  return {
    vehicles: new Set(),
    boats: new Set(),
    breakdowns: 0,
    personnel: 0,
    identified: 0,
    controlled: 0,
    registered: 0,
    distanceNm: 0,
    distanceKm: 0,
    fuelLiters: 0,
    fulfilled: 0,
    assigned: 0,
    fulfilledByCommand: { PRENA: 0, COMFLO: 0 },
    assignedByCommand: { PRENA: 0, COMFLO: 0 },
  };
}

function meansKey(patrol) {
  const plate = String(patrol?.fulfillment?.vehicle || "").trim().toUpperCase();
  if (plate) return plate;
  return `sin-matricula:${patrol?._id || patrol?.id || ""}:${patrol?.date || ""}:${patrol?.number || ""}`;
}

function commandOf(patrol, unitNames) {
  const acronym = String(patrol?.unitAcronym || "").trim().toUpperCase();
  const command = unitNames?.get?.(acronym)?.highCommand || "";
  if (command === "PRENA" || command === "COMFLO") return command;
  return "";
}

function addPatrol(bucket, patrol, unitNames) {
  const command = commandOf(patrol, unitNames);
  bucket.assigned += 1;
  if (command) bucket.assignedByCommand[command] += 1;
  if (patrol?.status === "fulfilled" && command) bucket.fulfilledByCommand[command] += 1;
  if (patrol?.status === "fulfilled") bucket.fulfilled += 1;
  if (patrol?.status !== "fulfilled" || !patrol.fulfillment) return;
  const key = meansKey(patrol);
  if (patrol.kind === "terrestre") bucket.vehicles.add(key);
  else if (patrol.kind === "fluvial") bucket.boats.add(key);
  const fulfillment = patrol.fulfillment;
  const craft = fulfillment.controlledCraft || {};
  bucket.breakdowns += Number(fulfillment.breakdowns) || 0;
  bucket.personnel += Number(fulfillment.personnel) || 0;
  bucket.identified += Number(fulfillment.identifiedPersons) || 0;
  bucket.controlled +=
    (Number(craft.sports) || 0) +
    (Number(craft.merchant) || 0) +
    (Number(craft.fishing) || 0);
  bucket.registered += Number(fulfillment.registeredCraft) || 0;
  bucket.distanceNm += Number(fulfillment.distanceNm) || 0;
  bucket.distanceKm += Number(fulfillment.distanceKm) || 0;
  bucket.fuelLiters += Number(fulfillment.fuel?.liters) || 0;
}

function ratio(part, total) {
  if (!total) return null;
  return (part / total) * 100;
}

function finalize(bucket) {
  const means = bucket.vehicles.size + bucket.boats.size;
  return {
    vehicles: bucket.vehicles.size,
    boats: bucket.boats.size,
    breakdowns: bucket.breakdowns,
    personnel: bucket.personnel,
    identified: bucket.identified,
    controlled: bucket.controlled,
    registered: bucket.registered,
    distanceNm: bucket.distanceNm,
    distanceKm: bucket.distanceKm,
    fuelLiters: bucket.fuelLiters,
    fulfilled: bucket.fulfilled,
    assigned: bucket.assigned,
    breakdownsPerMeans: means > 0 ? bucket.breakdowns / means : null,
    fulfilledPrena: bucket.fulfilledByCommand.PRENA,
    assignedPrena: bucket.assignedByCommand.PRENA,
    fulfilledComflo: bucket.fulfilledByCommand.COMFLO,
    assignedComflo: bucket.assignedByCommand.COMFLO,
    executionPrena: ratio(bucket.fulfilledByCommand.PRENA, bucket.assignedByCommand.PRENA),
    executionComflo: ratio(bucket.fulfilledByCommand.COMFLO, bucket.assignedByCommand.COMFLO),
  };
}

export function percentChange(current, previous) {
  if (!previous) return current ? null : 0;
  return ((current - previous) / previous) * 100;
}

export function buildPatrolReport(patrols, year, month, unitNames) {
  const months = Array.from({ length: 12 }, () => emptyBucket());
  const previousDecember = emptyBucket();
  const sameMonthLastYear = emptyBucket();

  for (const patrol of patrols || []) {
    const [patrolYear, patrolMonth] = String(patrol?.date || "").split("-").map(Number);
    if (!patrolYear || !patrolMonth) continue;
    if (patrolYear === year && patrolMonth >= 1 && patrolMonth <= 12) {
      addPatrol(months[patrolMonth - 1], patrol, unitNames);
    }
    if (patrolYear === year - 1 && patrolMonth === 12) {
      addPatrol(previousDecember, patrol, unitNames);
    }
    if (patrolYear === year - 1 && patrolMonth === month) {
      addPatrol(sameMonthLastYear, patrol, unitNames);
    }
  }

  const series = months.map(finalize);
  const previous = month === 1 ? finalize(previousDecember) : series[month - 2];
  const fuelChange = series.map((row, index) => {
    const previousLiters = index === 0 ? finalize(previousDecember).fuelLiters : series[index - 1].fuelLiters;
    return percentChange(row.fuelLiters, previousLiters);
  });

  return {
    series,
    current: series[month - 1],
    previous,
    lastYear: finalize(sameMonthLastYear),
    fuelChange,
  };
}
