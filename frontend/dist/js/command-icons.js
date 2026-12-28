// Persisted command IDs stay independent of labels, locale and SVG paths.
// Menus opt into icons. Toolbar, overflow and command search reuse the same names.
export const commandIcons=Object.freeze({
  import:'importData',nameLookup:'findName',image:'scanImage',library:'library',regions:'regions',
  print:'print',style:'journal',settings:'styleControls',fit:'fit',color:'colorAtoms',stereo:'stereoLabel',
  ruler:'ruler',snap:'magnet',clean:'clean',options:'layouts',part:'cleanPart',norm:'paintRoll',
  grid:'gridLines',route:'arrangeReaction',conditions:'reactionConditions',template:'reactionTemplate',
  check:'checkStructure',ion:'acidBase',shape:'conformer',orbital:'orbitalLevels',nmr:'spectrum',hrms:'isotope',
  search:'findFragment',props:'liveMeter',compare:'compareBars',series:'cluster',book:'archive',
  optical:'opticalCurve',desk:'seriesDesk','nmr-series':'stackedPeaks',reactionLibrary:'reactionLibrary',
  axis:'chiralAxis',table:'properties',flow:'feed',review:'reviewRoute',mapping:'atomMap',
  cn:'nameZh',en:'nameEn',naming:'naming',save:'save',open:'open',newDoc:'newDoc',export:'export',
  undo:'undo',redo:'redo',copy:'copyImage',find:'search',
});
export const commandIcon = id => Object.hasOwn(commandIcons,id) ? commandIcons[id] : '';
// A single stored toolbar slot can copy either a picture or an Office object.
export const copyIcon = kind => kind === 'ole' ? 'copyObject' : commandIcons.copy;
