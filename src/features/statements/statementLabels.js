export function statementLabels(memberType, viewer) {
  if (viewer === 'MEMBER') {
    return memberType === 'CONSUMER'
      ? { movement: 'Amount payable by you', balance: 'Balance payable by you' }
      : { movement: 'Amount receivable by you this month', balance: 'Balance receivable by you' };
  }
  return memberType === 'CONSUMER'
    ? { movement: 'Receivable from consumer', balance: 'Balance receivable from consumer' }
    : { movement: 'Payable to producer this month', balance: 'Balance payable to producer' };
}
