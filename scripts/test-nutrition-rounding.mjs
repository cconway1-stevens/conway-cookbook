import {test} from 'node:test';
import assert from 'node:assert/strict';
import {labelValue,dailyValue,roundedLabelEquivalent} from '../src/lib/nutrition-rounding.mjs';
test('FDA-style display and separately scored rounded equivalence',()=>{
  assert.equal(labelValue('Calories',47,'kcal'),'45');
  assert.equal(labelValue('Calories',96,'kcal'),'100');
  assert.equal(labelValue('Fat',1.15,'g'),'1 g');
  assert.equal(roundedLabelEquivalent('Fat',1.15,'g',1),true);
  assert.equal(roundedLabelEquivalent('Fiber',5.53,'g',6),true);
  assert.equal(roundedLabelEquivalent('Saturated Fat',1.34,'g',1),false);
  assert.equal(roundedLabelEquivalent('Calories',248.98,'kcal',245),false);
  assert.equal(roundedLabelEquivalent('Protein',.856,'g',1),true);
  assert.equal(roundedLabelEquivalent('Cholesterol',3.3,'mg',0),false);
  assert.equal(roundedLabelEquivalent('Sodium',4.99,'mg',0),true);
  assert.equal(roundedLabelEquivalent('Sodium',null,'mg',0),null);
  assert.equal(roundedLabelEquivalent('Sodium',20,'mg',null),null);
  assert.equal(labelValue('Calories',null,'kcal'),'—');
  assert.equal(dailyValue('Sodium',1150,2300),'50%');
});
