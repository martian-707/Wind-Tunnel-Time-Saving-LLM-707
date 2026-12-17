// Plain text only. Preparing an enquiry never initiates contact with a facility.
export function enquiry(section,analysis) {
  const {plan,proposed,min,max}=analysis;
  const checks=section.checks.filter(c=>c.state!=='match');
  const balance=plan.balance?'a balance with at least '+plan.balance+' components':'no specified balance';
  const instruments=[balance,plan.piv?'particle image velocimetry':'',plan.ground?'speed-matched moving ground':''].filter(Boolean);
  return [
    'Subject: '+plan.name+' | '+section.name+' capability enquiry','',
    'Dear '+section.operator+' team,','',
    'I am assessing the suitability of the '+section.name+' for a proposed campaign. Could you confirm whether the following requirements can be accommodated?','',
    '- Model envelope including supports: '+plan.width+' m wide by '+plan.height+' m high.',
    '- Peak projected area: '+plan.area+' m². Our preliminary geometric blockage estimate is '+section.blockage.toFixed(2)+'% against our planning limit of '+plan.limit+'%.',
    '- Airspeed: '+(min===max?min:min+' to '+max)+' m/s.',
    '- Instrumentation: '+instruments.join(', ')+'.',
    '- Proposed programme: '+proposed.steps.length+' runs, including '+proposed.steps.filter(r=>r.role!=='run').length+' protected controls or repeats.','',
    ...(checks.length?['Our preliminary screen flagged the following points for review.',...checks.map(c=>'- '+c.label+': '+c.detail), '']:[]),
    'Please advise on clearance, mounting constraints, instrument ranges, minimum booking time and the setup time required. A quotation and an indication of availability would also be helpful.','',
    'Thank you.'
  ].join('\n');
}
