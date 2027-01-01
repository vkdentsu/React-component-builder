import * as Babel from '@babel/standalone';

const isPrimitiveNode = (node) => (
  node?.type === 'StringLiteral'
  || node?.type === 'NumericLiteral'
  || node?.type === 'BooleanLiteral'
  || node?.type === 'NullLiteral'
  || (
    node?.type === 'TemplateLiteral'
    && node.expressions.length === 0
  )
);

const getPropertyName = (property) => {
  if (!property || property.type !== 'ObjectProperty' || property.computed) return null;
  if (property.key.type === 'Identifier') return property.key.name;
  if (property.key.type === 'StringLiteral') return property.key.value;
  return null;
};

const getPrimitiveValue = (node) => {
  if (node.type === 'NullLiteral') return null;
  if (node.type === 'TemplateLiteral') return node.quasis[0]?.value?.cooked ?? '';
  return node.value;
};

const getPrimitiveProperties = (objectExpression, parentPath = []) => objectExpression.properties
  .flatMap((property) => {
    const name = getPropertyName(property);
    if (!name) return [];
    const path = [...parentPath, name];

    if (property.value?.type === 'ObjectExpression') {
      return getPrimitiveProperties(property.value, path);
    }

    return isPrimitiveNode(property.value)
      ? [[JSON.stringify(path), { path, property }]]
      : [];
  });

const getStaticConfigValue = (node) => {
  if (isPrimitiveNode(node)) return getPrimitiveValue(node);
  if (node?.type === 'ArrayExpression') {
    const values = node.elements.map(getStaticConfigValue);
    return values.some((value) => value === undefined) ? undefined : values;
  }
  if (node?.type === 'ObjectExpression') {
    const entries = node.properties.map((property) => {
      const name = getPropertyName(property);
      return name
        ? [name, getStaticConfigValue(property.value)]
        : null;
    });
    if (entries.some((entry) => !entry || entry[1] === undefined)) return undefined;
    return Object.fromEntries(entries);
  }
  return undefined;
};

const getStaticAttributeValue = (attribute) => {
  const value = attribute?.value;
  if (value?.type === 'StringLiteral') {
    return { text: value.value, node: value };
  }
  if (
    value?.type === 'JSXExpressionContainer'
    && value.expression?.type === 'TemplateLiteral'
    && value.expression.expressions.length === 0
  ) {
    return {
      text: value.expression.quasis[0]?.value?.cooked ?? '',
      node: value.expression,
    };
  }
  return null;
};

const CODE_TEXT_PATTERNS = [
  /@(?:media|supports|keyframes|container)\b/i,
  /\b(?:const|let|var|function|return|import|export)\b/,
  /=>/,
  /\b(?:display|position|grid-template|flex|margin|padding|color|background)\s*:/i,
  /[{};]/,
  /\/\*|\*\//,
];

const isCodeText = (text) => CODE_TEXT_PATTERNS.some((pattern) => pattern.test(text));

const getElementContext = (path) => {
  const elements = [];
  let current = path;
  while (current) {
    current = current.findParent((parent) => parent.isJSXElement());
    if (!current) break;
    const name = current.node.openingElement.name;
    const elementName = name?.type === 'JSXIdentifier' ? name.name : '';
    const attributes = current.node.openingElement.attributes;
    const classAttribute = attributes.find((attribute) => (
      attribute.type === 'JSXAttribute' && attribute.name.name === 'className'
    ));
    const hrefAttribute = attributes.find((attribute) => (
      attribute.type === 'JSXAttribute' && attribute.name.name === 'href'
    ));
    const authorableAttribute = attributes.find((attribute) => (
      attribute.type === 'JSXAttribute' && attribute.name.name === 'data-authorable'
    ));
    elements.push({
      elementName,
      classValue: classAttribute ? getStaticAttributeValue(classAttribute)?.text || '' : '',
      hrefValue: hrefAttribute ? getStaticAttributeValue(hrefAttribute)?.text || '' : '',
      authorable: authorableAttribute
        ? getStaticAttributeValue(authorableAttribute)?.text
        : undefined,
    });
    current = current.parentPath;
  }
  return elements;
};

const isAuthorableVisibleText = (text, path) => {
  const trimmed = text.trim();
  if (!trimmed || isCodeText(trimmed)) return false;
  const context = getElementContext(path);
  const socialContext = context.some(({ classValue, hrefValue }) => (
    /(?:^|[\s_-])(?:icon|social|logo|brand)(?:[\s_-]|$)/i.test(classValue)
    || /(?:linkedin|twitter|facebook|behance|medium|instagram|github|pinterest)/i.test(hrefValue)
  ));
  if (
    context.some(({ elementName }) => elementName === 'style' || elementName === 'script')
    || context.some(({ authorable }) => authorable === 'false')
    || socialContext
  ) {
    return false;
  }
  if (trimmed.length > 2) return true;
  if (trimmed.length === 2) return true;
  return false;
};

const findLayoutConfigs = (elementPath) => {
  let current = elementPath;
  const layouts = [];
  const seen = new Set();

  while (current?.isJSXElement()) {
    for (const attribute of current.node.openingElement.attributes) {
      if (attribute.type !== 'JSXAttribute') continue;

      if (attribute.name.name === 'className') {
        const staticValue = getStaticAttributeValue(attribute);
        if (staticValue?.node.start == null || staticValue.node.end == null) continue;

        const tokens = staticValue.text.matchAll(/(?:^|\s)([^\s]+)/g);
        for (const match of tokens) {
          const token = match[1];
          const breakpoint = token.includes(':') ? token.slice(0, token.lastIndexOf(':')) : 'base';
          const utility = token.slice(token.lastIndexOf(':') + 1);
          let layout;

          const gridColumns = utility.match(/^grid-cols-(\d+)$/);
          if (gridColumns) {
            layout = {
              kind: 'className',
              property: 'grid-columns',
              label: `Grid columns (${breakpoint})`,
              columns: Number(gridColumns[1]),
              token,
            };
          } else {
            const gap = utility.match(/^gap-(\d+)$/);
            if (gap) {
              layout = {
                kind: 'className',
                property: 'gap',
                label: `Gap (${breakpoint})`,
                value: Number(gap[1]),
                token,
              };
            }
          }

          if (!layout) continue;
          const identity = `${staticValue.node.start}:${staticValue.node.end}:${token}`;
          if (seen.has(identity)) continue;
          seen.add(identity);
          layouts.push({
            ...layout,
            start: staticValue.node.start,
            end: staticValue.node.end,
            classValue: staticValue.text,
          });
        }
      }

      if (attribute.name.name === 'style') {
        const expression = attribute.value?.type === 'JSXExpressionContainer'
          ? attribute.value.expression
          : null;
        if (expression?.type !== 'ObjectExpression') continue;

        const property = expression.properties.find((item) => (
          getPropertyName(item) === 'gridTemplateColumns'
          && isPrimitiveNode(item.value)
        ));
        if (!property) continue;

        const value = getPrimitiveValue(property.value);
        if (typeof value === 'string' && property.value.start != null && property.value.end != null) {
          const gridMatch = value.match(/repeat\(\s*(\d+)\s*,/);
          if (gridMatch) {
            layouts.push({
              kind: 'gridTemplateColumns',
              property: 'grid-columns',
              label: 'Grid columns',
              columns: Number(gridMatch[1]),
              start: property.value.start,
              end: property.value.end,
              value,
            });
          }
        }
      }
    }

    current = current.parentPath;
  }

  return layouts;
};

const extractFields = (arrayExpression) => {
  const items = arrayExpression.elements;
  if (items.length < 1 || items.some((item) => !item)) return null;

  if (items.every(isPrimitiveNode)) {
    return {
      itemKind: 'primitive',
      items: items.map((node) => ({
        start: node.start,
        end: node.end,
        values: [{
          key: 'value',
          value: getPrimitiveValue(node),
          start: node.start,
          end: node.end,
          type: node.type,
        }],
      })),
      fields: ['value'],
    };
  }
  if (items.some((item) => item.type !== 'ObjectExpression')) return null;

  const propertiesByItem = items.map((item) => new Map(getPrimitiveProperties(item)));
  const commonKeys = [...propertiesByItem[0].keys()].filter((key) => (
    propertiesByItem.every((properties) => properties.has(key))
  ));
  if (commonKeys.length === 0) return null;

  return {
    itemKind: 'object',
    items: items.map((item, index) => ({
      start: item.start,
      end: item.end,
      values: commonKeys.map((key) => {
        const { path, property } = propertiesByItem[index].get(key);
        const node = property.value;
        return {
          key: path.join('.'),
          path,
          value: getPrimitiveValue(node),
          start: node.start,
          end: node.end,
          type: node.type,
        };
      }),
    })),
    fields: commonKeys.map((key) => JSON.parse(key).join('.')),
  };
};

const getComponentPropSuggestions = (componentPath) => {
  const params = componentPath.node.params;
  const parameter = params[0];
  if (!parameter) return [];

  let candidates;
  let propsBinding = null;
  if (parameter.type === 'ObjectPattern') {
    candidates = parameter.properties.flatMap((property) => {
      if (property.type !== 'ObjectProperty') return [];
      const name = getPropertyName(property);
      if (!name) return [];
      const defaultValue = property.value.type === 'AssignmentPattern'
        ? property.value.right
        : null;
      return [{
        name,
        value: defaultValue ? getStaticConfigValue(defaultValue) : undefined,
        bindingName: property.value.type === 'AssignmentPattern'
          ? property.value.left.name
          : property.value.name,
      }];
    });
  } else if (parameter.type === 'Identifier') {
    propsBinding = componentPath.scope.getBinding(parameter.name);
    if (!propsBinding) return [];
    candidates = [...new Set(propsBinding.referencePaths.flatMap((reference) => {
      const member = reference.parentPath;
      if (
        !member?.isMemberExpression()
        || member.node.object !== reference.node
        || member.node.computed
        || member.node.property.type !== 'Identifier'
      ) return [];
      return [member.node.property.name];
    }))].map((name) => ({ name, value: undefined }));
  } else {
    return [];
  }

  const candidateBindings = candidates.map((candidate) => ({
    ...candidate,
    binding: candidate.bindingName
      ? componentPath.scope.getBinding(candidate.bindingName)
      : null,
  }));
  const imageProps = new Set();
  const markImageReferences = (expressionPath) => {
    if (!expressionPath?.node) return;
    const markIdentifier = (identifierPath) => {
      if (!identifierPath.isReferencedIdentifier()) return;
      const binding = identifierPath.scope.getBinding(identifierPath.node.name);
      const candidate = candidateBindings.find((item) => item.binding && item.binding === binding);
      if (candidate) imageProps.add(candidate.name);

      if (propsBinding && binding === propsBinding) {
        const member = identifierPath.parentPath;
        if (
          member?.isMemberExpression()
          && member.node.object === identifierPath.node
          && !member.node.computed
          && member.node.property.type === 'Identifier'
          && candidateBindings.some((item) => item.name === member.node.property.name)
        ) {
          imageProps.add(member.node.property.name);
        }
      }
    };

    if (expressionPath.isReferencedIdentifier()) markIdentifier(expressionPath);
    expressionPath.traverse({ Identifier: markIdentifier });
  };

  componentPath.traverse({
    JSXAttribute(attributePath) {
      const attributeName = attributePath.node.name.name;
      const value = attributePath.get('value');
      if (attributeName === 'src' && value.isJSXExpressionContainer()) {
        markImageReferences(value.get('expression'));
        return;
      }
      if (attributeName !== 'style' || !value.isJSXExpressionContainer()) return;

      const style = value.get('expression');
      if (!style.isObjectExpression()) return;
      style.get('properties').forEach((propertyPath) => {
        const propertyName = getPropertyName(propertyPath.node);
        if (propertyName !== 'backgroundImage' && propertyName !== 'background') return;
        markImageReferences(propertyPath.get('value'));
      });
    },
  });

  return candidateBindings.map((candidate) => ({
    name: candidate.name,
    value: candidate.value,
    ...(imageProps.has(candidate.name) ? { type: 'image' } : {}),
  }));
};

const getArrayDeclaration = (declarator) => {
  const identifier = declarator.id.type === 'Identifier'
    ? declarator.id
    : declarator.id.type === 'ArrayPattern'
      ? declarator.id.elements.find((element) => element?.type === 'Identifier')
      : null;
  if (!identifier) return null;

  const initializerCall = declarator.init?.type === 'CallExpression'
    && (
      (
        declarator.init.callee.type === 'Identifier'
        && declarator.init.callee.name === 'useState'
      )
      || (
        declarator.init.callee.type === 'MemberExpression'
        && declarator.init.callee.property.name === 'useState'
      )
    );
  const initializer = declarator.init?.type === 'ArrayExpression'
    ? declarator.init
    : initializerCall && declarator.init.arguments[0]?.type === 'ArrayExpression'
      ? declarator.init.arguments[0]
      : null;
  if (!initializer) return null;

  const fields = extractFields(initializer);
  return fields
    ? { name: identifier.name, array: initializer, ...fields }
    : null;
};

export function inspectGeneratedJsx(source, componentName = '') {
  if (typeof source !== 'string' || !source.trim()) {
    return { lists: [], images: [], contentFields: [], assetFields: [], componentProps: [], error: null };
  }

  const declarations = new Map();
  const mappedLists = [];
  const images = [];
  let contentFields = [];
  let assetFields = [];
  let componentProps = [];

  try {
    Babel.transform(source, {
      ast: false,
      code: false,
      configFile: false,
      babelrc: false,
      presets: [['react', { runtime: 'classic' }]],
      plugins: [() => ({
        visitor: {
          FunctionDeclaration(path) {
            if (path.node.id?.name === componentName) {
              componentProps = getComponentPropSuggestions(path);
            }
          },
          VariableDeclarator(path) {
            if (
              path.node.id?.type === 'Identifier'
              && path.node.init?.type === 'ObjectExpression'
            ) {
              const primitiveProperties = getPrimitiveProperties(path.node.init);
              const fields = primitiveProperties.map(([, entry]) => ({
                key: entry.path.join('.'),
                path: entry.path,
                value: getStaticConfigValue(entry.property.value),
                start: entry.property.value.start,
                end: entry.property.value.end,
              }));
              if (path.node.id.name === 'Content') contentFields = fields;
              if (path.node.id.name === 'Assets') assetFields = fields;
            }
            const declaration = getArrayDeclaration(path.node);
            if (declaration) declarations.set(path.node, declaration);
            if (path.node.id.type === 'Identifier' && path.node.id.name === componentName) {
              const componentPath = path.get('init');
              if (componentPath.isArrowFunctionExpression() || componentPath.isFunctionExpression()) {
                componentProps = getComponentPropSuggestions(componentPath);
              }
            }
          },
          CallExpression(path) {
            const callee = path.node.callee;
            if (
              callee.type !== 'MemberExpression'
              || callee.computed
              || callee.property.name !== 'map'
              || callee.object.type !== 'Identifier'
            ) return;

            const binding = path.scope.getBinding(callee.object.name);
            if (!binding || binding.path.node.type !== 'VariableDeclarator') return;

            const elementPath = path.findParent((parent) => parent.isJSXElement());
            mappedLists.push({
              declarator: binding.path.node,
              layouts: elementPath ? findLayoutConfigs(elementPath) : [],
            });
          },
          JSXAttribute(path) {
            const attributeName = path.node.name.name;
            const staticValue = getStaticAttributeValue(path.node);
            if (staticValue?.node.start == null || staticValue.node.end == null) return;
            const elementContext = getElementContext(path);
            if (elementContext.some(({ authorable }) => authorable === 'false')) return;

            if (attributeName === 'src') {
              const imageElement = path.findParent((parent) => (
                parent.isJSXElement()
                && parent.node.openingElement.name.type === 'JSXIdentifier'
                && parent.node.openingElement.name.name === 'img'
              ));
              if (imageElement) {
                images.push({
                  start: staticValue.node.start,
                  end: staticValue.node.end,
                  value: staticValue.text,
                });
              }
            }

            if (
              ['alt', 'title', 'placeholder', 'label', 'value', 'name', 'aria-label', 'aria-description']
                .includes(attributeName)
            ) {
              contentFields.push({
                key: attributeName,
                value: staticValue.text,
                start: staticValue.node.start,
                end: staticValue.node.end,
                kind: 'jsxAttribute',
              });
            }
          },
          JSXText(path) {
            const parentElement = path.findParent((parent) => parent.isJSXElement());
            const parentName = parentElement?.node.openingElement.name;
            if (
              parentName?.type === 'JSXIdentifier'
              && ['style', 'script'].includes(parentName.name)
            ) return;
            if (getElementContext(path).some(({ authorable }) => authorable === 'false')) return;
            const text = path.node.value;
            const trimmed = text.trim();
            if (!isAuthorableVisibleText(text, path)) return;
            const leadingWhitespace = text.length - text.trimStart().length;
            const trailingWhitespace = text.length - text.trimEnd().length;
            contentFields.push({
              key: `Text ${contentFields.filter((field) =>
                field.kind === 'jsxText' || field.kind === 'jsxExpression'
              ).length + 1}`,
              value: trimmed,
              start: path.node.start + leadingWhitespace,
              end: path.node.end - trailingWhitespace,
              kind: 'jsxText',
            });
          },
          JSXExpressionContainer(path) {
            if (path.parentPath?.isJSXAttribute()) return;
            const expression = path.node.expression;
            if (
              expression?.type !== 'StringLiteral'
              && !(
                expression?.type === 'TemplateLiteral'
                && expression.expressions.length === 0
              )
            ) return;
            const value = expression.type === 'StringLiteral'
              ? expression.value
              : expression.quasis[0]?.value?.cooked ?? '';
            if (!isAuthorableVisibleText(value, path)) return;
            if (getElementContext(path).some(({ authorable }) => authorable === 'false')) return;
            contentFields.push({
              key: `Text ${contentFields.filter((field) =>
                field.kind === 'jsxText' || field.kind === 'jsxExpression'
              ).length + 1}`,
              value,
              start: expression.start,
              end: expression.end,
              kind: 'jsxExpression',
            });
          },
        },
      })],
    });

    const seen = new Set();
    const lists = mappedLists
      .filter(({ declarator }) => {
        if (seen.has(declarator)) return false;
        seen.add(declarator);
        return declarations.has(declarator);
      })
      .map(({ declarator, layouts }) => {
        const declaration = declarations.get(declarator);
        return {
          name: declaration.name,
          items: declaration.items,
          fields: declaration.fields,
          itemKind: declaration.itemKind,
          arrayStart: declaration.array.start,
          arrayEnd: declaration.array.end,
          layouts,
        };
      });

    return { lists, images, contentFields, assetFields, componentProps, error: null };
  } catch (error) {
    return {
      lists: [],
      images: [],
      contentFields: [],
      assetFields: [],
      componentProps: [],
      error: error.message || 'Could not inspect this JSX.',
    };
  }
}

export function replaceJsxRange(source, start, end, value) {
  if (
    typeof source !== 'string'
    || !Number.isInteger(start)
    || !Number.isInteger(end)
    || start < 0
    || end < start
    || end > source.length
  ) {
    throw new Error('The JSX edit range is invalid.');
  }

  return `${source.slice(0, start)}${JSON.stringify(value)}${source.slice(end)}`;
}

export function replaceJsxTextRange(source, start, end, value) {
  if (
    typeof source !== 'string'
    || !Number.isInteger(start)
    || !Number.isInteger(end)
    || start < 0
    || end < start
    || end > source.length
  ) {
    throw new Error('The JSX text edit range is invalid.');
  }

  const escaped = String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/{/g, '&#123;')
    .replace(/}/g, '&#125;');
  return `${source.slice(0, start)}${escaped}${source.slice(end)}`;
}

export function setGeneratedJsxGridColumns(source, grid, columns) {
  const nextColumns = Math.max(1, Math.min(6, Number(columns) || 1));
  if (grid.kind === 'className') {
    const nextToken = grid.token.replace(/grid-cols-\d+$/, `grid-cols-${nextColumns}`);
    const nextValue = grid.classValue.replace(
      new RegExp(`(^|\\s)${grid.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`),
      (_match, leadingSpace) => `${leadingSpace}${nextToken}`,
    );
    return replaceJsxRange(source, grid.start, grid.end, nextValue);
  }

  if (grid.kind === 'gridTemplateColumns') {
    const nextValue = String(grid.value).replace(
      /repeat\(\s*\d+\s*,/,
      (match) => match.replace(/\d+/, String(nextColumns)),
    );
    return replaceJsxRange(source, grid.start, grid.end, nextValue);
  }

  return source;
}

export function setGeneratedJsxGap(source, layout, gap) {
  const nextGap = Math.max(0, Math.min(12, Number(gap) || 0));
  if (layout.kind !== 'className' || layout.property !== 'gap') return source;
  const nextToken = layout.token.replace(/gap-\d+$/, `gap-${nextGap}`);
  const nextValue = layout.classValue.replace(
    new RegExp(`(^|\\s)${layout.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`),
    (_match, leadingSpace) => `${leadingSpace}${nextToken}`,
  );
  return replaceJsxRange(source, layout.start, layout.end, nextValue);
}
export function addGeneratedJsxListItem(source, list) {
  if (!list || !Array.isArray(list.items)) {
    throw new Error('The editable item list could not be found.');
  }

  const firstItem = list.items[0];
  const template = source.slice(firstItem.start, firstItem.end);
  const idField = firstItem.values.find((field) => field.path?.length === 1 && field.key === 'id');
  let newTemplate = template;
  if (idField?.type === 'StringLiteral') {
    const newId = globalThis.crypto?.randomUUID?.() || `${idField.value}-copy`;
    newTemplate = replaceJsxRange(
      newTemplate,
      idField.start - firstItem.start,
      idField.end - firstItem.start,
      newId,
    );
  } else if (idField?.type === 'NumericLiteral') {
    const maxId = Math.max(...list.items.map((item) => (
      Number(item.values.find((field) => field.path?.length === 1 && field.key === 'id')?.value) || 0
    )));
    newTemplate = replaceJsxRange(
      newTemplate,
      idField.start - firstItem.start,
      idField.end - firstItem.start,
      maxId + 1,
    );
  }
  const insertionPoint = list.arrayEnd - 1;
  const lastItemEnd = list.items[list.items.length - 1]?.end;
  const trailingSource = lastItemEnd == null
    ? ''
    : source.slice(lastItemEnd, insertionPoint);
  const separator = list.items.length > 0 && !/,\s*$/.test(trailingSource) ? ',' : '';

  return `${source.slice(0, insertionPoint)}${separator}\n  ${newTemplate}${source.slice(insertionPoint)}`;
}

export function removeGeneratedJsxListItem(source, list, index) {
  const item = list?.items?.[index];
  if (!item) throw new Error('The selected item could not be found.');

  let start = item.start;
  let end = item.end;
  if (index < list.items.length - 1) {
    end = list.items[index + 1].start;
  } else if (index > 0) {
    start = list.items[index - 1].end;
  }

  return `${source.slice(0, start)}${source.slice(end)}`;
}
