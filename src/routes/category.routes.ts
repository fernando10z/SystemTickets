import { Router } from 'express';
import { CategoryController } from '@controllers/CategoryController';
import { authenticate } from '@middleware/auth.middleware';
import { requirePermission } from '@middleware/permission.middleware';
import { validate, validateId } from '@middleware/validation.middleware';
import { 
  createCategoryValidator, 
  updateCategoryValidator 
} from '@validators/category.validator';

const router = Router();
const categoryController = new CategoryController();

// Todas las rutas requieren autenticación
router.use(authenticate);

/**
 * @route   GET /api/categories
 * @desc    Listar todas las categorías
 * @access  Private
 */
router.get(
  '/',
  categoryController.listCategories
);

/**
 * @route   GET /api/categories/types
 * @desc    Listar tipos de ticket
 * @access  Private
 */
router.get(
  '/types',
  categoryController.listTypes
);

/**
 * @route   GET /api/categories/priorities
 * @desc    Listar prioridades
 * @access  Private
 */
router.get(
  '/priorities',
  categoryController.listPriorities
);

/**
 * @route   GET /api/categories/urgencies
 * @desc    Listar urgencias
 * @access  Private
 */
router.get(
  '/urgencies',
  categoryController.listUrgencies
);

/**
 * @route   GET /api/categories/impacts
 * @desc    Listar impactos
 * @access  Private
 */
router.get(
  '/impacts',
  categoryController.listImpacts
);

/**
 * @route   GET /api/categories/states
 * @desc    Listar estados de ticket
 * @access  Private
 */
router.get(
  '/states',
  categoryController.listStates
);

/**
 * ✅ NUEVA RUTA - AGREGAR ESTO
 * @route   GET /api/categories/areas
 * @desc    Listar áreas
 * @access  Private
 */
router.get(
  '/areas',
  categoryController.listAreas
);

/**
 * ⚠️ IMPORTANTE: Esta ruta debe ir DESPUÉS de todas las rutas específicas
 * porque /:id captura cualquier cosa
 * 
 * @route   GET /api/categories/:id
 * @desc    Obtener categoría por ID
 * @access  Private
 */
router.get(
  '/:id',
  validateId('id'),
  categoryController.getById
);

/**
 * @route   POST /api/categories
 * @desc    Crear nueva categoría
 * @access  Private (configuracion.categorias)
 */
router.post(
  '/',
  validate(createCategoryValidator),
  requirePermission('configuracion.categorias'),
  categoryController.create
);

/**
 * @route   PATCH /api/categories/:id
 * @desc    Actualizar categoría
 * @access  Private (configuracion.categorias)
 */
router.patch(
  '/:id',
  validateId('id'),
  validate(updateCategoryValidator),
  requirePermission('configuracion.categorias'),
  categoryController.update
);

/**
 * @route   DELETE /api/categories/:id
 * @desc    Eliminar categoría (soft delete)
 * @access  Private (configuracion.categorias)
 */
router.delete(
  '/:id',
  validateId('id'),
  requirePermission('configuracion.categorias'),
  categoryController.delete
);

export default router;