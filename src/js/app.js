// Combine State & All Feature Modules (Preserving Getters & Descriptors)
function mergeDescriptors(target, ...sources) {
  for (const src of sources) {
    Object.defineProperties(target, Object.getOwnPropertyDescriptors(src));
  }
  return target;
}

function appData() {
  return mergeDescriptors(
    createInitialState(),
    coreMethods,
    routerMethods,
    systemSeedMethods,
    authGetters,
    reportGetters,
    financeGetters,
    walletActions,
    userAuthActions,
    dateFormatHelpers,
    modalFormActions,
    transactionActions,
    archiveActions,
    reportActions
  );
}
