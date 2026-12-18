type IncludedObjects = typeof import('./config').config.include;
type PageObjects = {
  [Name in keyof IncludedObjects]: InstanceType<IncludedObjects[Name]>;
};

declare namespace CodeceptJS {
  interface I extends PlaywrightTs {}
  interface SupportObject extends PageObjects {}
}
