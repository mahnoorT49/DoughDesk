import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import {
	getProductUnits,
	getProducts,
	getProductDetail,
	registerProduct,
	editProduct,
	removeProduct,
} from '../utils/productHandler.js';

const ProductRoutes = Router();

// Helper endpoint for interchangeable recipe unit dropdowns (placed above /:idOrName)
ProductRoutes.get('/units', getProductUnits);

ProductRoutes.use('/', reqAuth);

ProductRoutes.get('/', getProducts);
ProductRoutes.get('/:idOrName', getProductDetail);
ProductRoutes.post('/', registerProduct);
ProductRoutes.put('/', editProduct);
ProductRoutes.put('/:idOrName', editProduct);
ProductRoutes.delete('/', removeProduct);
ProductRoutes.delete('/:idOrName', removeProduct);

export default ProductRoutes;
